/**
 * Centralized rate-limiting policies and HTTP 429 helpers.
 * Pairs Cloudflare Workers native per-PoP Rate Limiting bindings (in prod)
 * with a bounded sliding-window limiter for exact per-route quotas.
 */

export interface RateLimitPolicy {
  name: string;
  limit: number;
  windowMs: number;
  edgeBucket: "auth" | "api";
}

export const RATE_LIMIT_POLICIES = {
  authLogin: { name: "auth_login", limit: 10, windowMs: 60_000, edgeBucket: "auth" },
  authAdminLogin: { name: "auth_admin_login", limit: 5, windowMs: 60_000, edgeBucket: "auth" },
  authRegister: { name: "auth_register", limit: 5, windowMs: 60_000 * 10, edgeBucket: "auth" },
  authForgotPassword: { name: "auth_forgot_password", limit: 3, windowMs: 60_000 * 15, edgeBucket: "auth" },
  authResetPassword: { name: "auth_reset_password", limit: 6, windowMs: 60_000 * 15, edgeBucket: "auth" },
  authResendVerify: { name: "auth_resend_verify", limit: 3, windowMs: 60_000 * 15, edgeBucket: "auth" },
  profilePassword: { name: "profile_password", limit: 6, windowMs: 60_000 * 15, edgeBucket: "auth" },
  profileUpdate: { name: "profile_update", limit: 15, windowMs: 60_000 * 5, edgeBucket: "api" },
  profileDelete: { name: "profile_delete", limit: 3, windowMs: 60_000 * 15, edgeBucket: "auth" },
  postCreate: { name: "post_create", limit: 10, windowMs: 60_000 * 60, edgeBucket: "api" },
  postUpdate: { name: "post_update", limit: 20, windowMs: 60_000 * 60, edgeBucket: "api" },
  postFork: { name: "post_fork", limit: 15, windowMs: 60_000 * 60, edgeBucket: "api" },
  patchCreate: { name: "patch_create", limit: 15, windowMs: 60_000 * 60, edgeBucket: "api" },
  patchReview: { name: "patch_review", limit: 30, windowMs: 60_000 * 10, edgeBucket: "api" },
  commentCreate: { name: "comment_create", limit: 20, windowMs: 60_000 * 10, edgeBucket: "api" },
  reactionToggle: { name: "reaction_toggle", limit: 40, windowMs: 60_000, edgeBucket: "api" },
  bookmarkToggle: { name: "bookmark_toggle", limit: 40, windowMs: 60_000, edgeBucket: "api" },
  followToggle: { name: "follow_toggle", limit: 30, windowMs: 60_000, edgeBucket: "api" },
  outdatedFlag: { name: "outdated_flag", limit: 15, windowMs: 60_000 * 10, edgeBucket: "api" },
  reportSubmit: { name: "report_submit", limit: 5, windowMs: 60_000 * 60, edgeBucket: "api" },
  uploadSign: { name: "upload_sign", limit: 12, windowMs: 60_000 * 10, edgeBucket: "api" },
  adminModeration: { name: "admin_moderation", limit: 30, windowMs: 60_000, edgeBucket: "api" },
  adminRead: { name: "admin_read", limit: 60, windowMs: 60_000, edgeBucket: "api" },
} as const satisfies Record<string, RateLimitPolicy>;

export interface CfRateLimiterBinding {
  limit: (options: { key: string }) => Promise<{ success: boolean }>;
}

export interface RateLimitResult {
  ok: boolean;
  limit: number;
  remaining: number;
  resetAtSec: number;
  retryAfterSec: number;
}

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 3_000;

export function getClientIp(request: Request): string {
  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;
  const fwd = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (fwd) return fwd;
  return "local";
}

export function checkPolicyRateLimit(params: {
  policy: RateLimitPolicy;
  subjectKey: string;
  now?: number;
}): RateLimitResult {
  const now = params.now ?? Date.now();
  const key = `${params.policy.name}:${params.subjectKey}`;

  if (buckets.size > MAX_BUCKETS) {
    for (const [k, b] of buckets.entries()) {
      if (b.resetAt <= now) buckets.delete(k);
    }
    if (buckets.size > MAX_BUCKETS) {
      const oldest = buckets.keys().next().value;
      if (oldest) buckets.delete(oldest);
    }
  }

  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    const resetAt = now + params.policy.windowMs;
    buckets.set(key, { count: 1, resetAt });
    return {
      ok: true,
      limit: params.policy.limit,
      remaining: Math.max(0, params.policy.limit - 1),
      resetAtSec: Math.ceil(resetAt / 1000),
      retryAfterSec: 0,
    };
  }

  if (existing.count >= params.policy.limit) {
    const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return {
      ok: false,
      limit: params.policy.limit,
      remaining: 0,
      resetAtSec: Math.ceil(existing.resetAt / 1000),
      retryAfterSec,
    };
  }

  existing.count += 1;
  return {
    ok: true,
    limit: params.policy.limit,
    remaining: Math.max(0, params.policy.limit - existing.count),
    resetAtSec: Math.ceil(existing.resetAt / 1000),
    retryAfterSec: 0,
  };
}

export function buildRateLimitHeaders(result: RateLimitResult): Record<string, string> {
  const headers: Record<string, string> = {
    "X-RateLimit-Limit": String(result.limit),
    "X-RateLimit-Remaining": String(result.remaining),
    "X-RateLimit-Reset": String(result.resetAtSec),
  };
  if (!result.ok) {
    headers["Retry-After"] = String(result.retryAfterSec);
  }
  return headers;
}

export async function checkEdgeAndPolicyLimit(params: {
  policy: RateLimitPolicy;
  subjectKey: string;
  edgeLimiter?: CfRateLimiterBinding | null;
  now?: number;
}): Promise<RateLimitResult> {
  const now = params.now ?? Date.now();
  if (params.edgeLimiter) {
    try {
      const edgeRes = await params.edgeLimiter.limit({
        key: `${params.policy.name}:${params.subjectKey}`,
      });
      if (!edgeRes.success) {
        return {
          ok: false,
          limit: params.policy.limit,
          remaining: 0,
          resetAtSec: Math.ceil((now + 60_000) / 1000),
          retryAfterSec: 60,
        };
      }
    } catch {
      // Fall through to local policy limiter if edge binding is unavailable.
    }
  }
  return checkPolicyRateLimit({ policy: params.policy, subjectKey: params.subjectKey, now });
}
