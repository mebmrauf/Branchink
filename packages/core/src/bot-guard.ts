/**
 * Free, zero-dependency second layer of bot protection (pairs with Cloudflare Turnstile):
 * 1. Invisible honeypot field trap (bots routinely autofill hidden fields).
 * 2. Minimum human interaction timing check (rejects instant automated submits).
 * 3. Bounded in-memory burst rate limiter per Worker isolate / Node process.
 */

export interface BotTrapResult {
  ok: boolean;
  reason?: "honeypot_filled" | "submitted_too_fast" | "invalid_timing";
}

export const BOT_MIN_SUBMIT_MS = 1_200;
export const BOT_MAX_FORM_AGE_MS = 1000 * 60 * 60 * 24; // 24 hours

export function verifyBotTrap(params: {
  honeypot?: string | null;
  formLoadedAt?: number | null;
  now?: number;
  minElapsedMs?: number;
}): BotTrapResult {
  if (typeof params.honeypot === "string" && params.honeypot.trim().length > 0) {
    return { ok: false, reason: "honeypot_filled" };
  }

  if (typeof params.formLoadedAt === "number" && Number.isFinite(params.formLoadedAt)) {
    const now = params.now ?? Date.now();
    const minElapsed = params.minElapsedMs ?? BOT_MIN_SUBMIT_MS;
    const elapsed = now - params.formLoadedAt;

    if (elapsed < -30_000 || elapsed > BOT_MAX_FORM_AGE_MS) {
      return { ok: false, reason: "invalid_timing" };
    }
    if (elapsed < minElapsed) {
      return { ok: false, reason: "submitted_too_fast" };
    }
  }

  return { ok: true };
}

interface RateBucket {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, RateBucket>();
const MAX_RATE_BUCKETS = 2_000;

/**
 * Lightweight per-isolate sliding window burst limiter.
 * Zero external dependencies and bounded memory footprint.
 */
export function checkRateLimit(params: {
  key: string;
  limit: number;
  windowMs: number;
  now?: number;
}): { ok: boolean; retryAfterSec: number } {
  const now = params.now ?? Date.now();

  if (rateBuckets.size > MAX_RATE_BUCKETS) {
    for (const [k, bucket] of rateBuckets.entries()) {
      if (bucket.resetAt <= now) rateBuckets.delete(k);
    }
    if (rateBuckets.size > MAX_RATE_BUCKETS) {
      const oldestKey = rateBuckets.keys().next().value;
      if (oldestKey) rateBuckets.delete(oldestKey);
    }
  }

  const existing = rateBuckets.get(params.key);
  if (!existing || existing.resetAt <= now) {
    rateBuckets.set(params.key, { count: 1, resetAt: now + params.windowMs });
    return { ok: true, retryAfterSec: 0 };
  }

  if (existing.count >= params.limit) {
    const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return { ok: false, retryAfterSec };
  }

  existing.count += 1;
  return { ok: true, retryAfterSec: 0 };
}
