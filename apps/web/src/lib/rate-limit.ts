import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import {
  buildRateLimitHeaders,
  checkEdgeAndPolicyLimit,
  getClientIp,
  sha256Hex,
  type CfRateLimiterBinding,
  type RateLimitPolicy,
} from "@branchink/core";
import { consumeDbRateLimit } from "@branchink/db";

const STRICT_GLOBAL_POLICIES = new Set(["auth_login", "auth_register", "auth_forgot_password", "auth_reset_password", "auth_resend_verify", "profile_password", "profile_delete", "report_submit"]);

function getEdgeLimiter(bucket: RateLimitPolicy["edgeBucket"]): CfRateLimiterBinding | null {
  try {
    const ctx = getCloudflareContext();
    const env = ctx.env as { WEB_AUTH_RL?: CfRateLimiterBinding; WEB_API_RL?: CfRateLimiterBinding };
    return (bucket === "auth" ? env.WEB_AUTH_RL : env.WEB_API_RL) ?? null;
  } catch {
    return null;
  }
}

export async function enforceWebRateLimit(
  request: Request,
  policy: RateLimitPolicy,
  userId?: string | null
): Promise<NextResponse | null> {
  const ip = getClientIp(request);
  const subjectKey = userId ? `${userId}:${ip}` : ip;
  const edgeLimiter = getEdgeLimiter(policy.edgeBucket);

  const edgeResult = await checkEdgeAndPolicyLimit({ policy, subjectKey, edgeLimiter });
  if (!edgeResult.ok) {
    return NextResponse.json(
      { error: "Too many requests. Please slow down and try again shortly." },
      { status: 429, headers: { "Cache-Control": "no-store", ...buildRateLimitHeaders(edgeResult) } }
    );
  }

  if (STRICT_GLOBAL_POLICIES.has(policy.name)) {
    try {
      const hashedKey = (await sha256Hex(`${policy.name}:${subjectKey}`)).slice(0, 32);
      const dbResult = await consumeDbRateLimit({
        key: `${policy.name}:${hashedKey}`,
        limit: policy.limit,
        windowMs: policy.windowMs,
      });
      if (dbResult && !dbResult.ok) {
        return NextResponse.json(
          { error: "Too many requests. Please slow down and try again shortly." },
          { status: 429, headers: { "Cache-Control": "no-store", ...buildRateLimitHeaders(dbResult) } }
        );
      }
    } catch {
      // Fail open on DB limiter transient errors since edge+isolate limiters already ran.
    }
  }

  return null;
}
