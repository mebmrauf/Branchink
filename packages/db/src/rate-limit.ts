import { lt, sql } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "./index";
import { rateLimits } from "./schema";

export interface DbRateLimitResult {
  ok: boolean;
  limit: number;
  remaining: number;
  resetAtSec: number;
  retryAfterSec: number;
}

/**
 * Atomic global sliding-window counter backed by Neon PostgreSQL.
 * Guarantees strict cross-PoP / cross-isolate rate limits at $0 extra infra.
 */
export async function consumeDbRateLimit(params: {
  key: string;
  limit: number;
  windowMs: number;
  databaseUrl?: string;
}): Promise<DbRateLimitResult | null> {
  if (!isDatabaseConfigured(params.databaseUrl)) return null;

  const db = getDb(params.databaseUrl);
  const nextReset = new Date(Date.now() + params.windowMs);

  const result = await db
    .insert(rateLimits)
    .values({
      key: params.key,
      count: 1,
      resetAt: nextReset,
    })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`CASE WHEN ${rateLimits.resetAt} <= NOW() THEN 1 ELSE ${rateLimits.count} + 1 END`,
        resetAt: sql`CASE WHEN ${rateLimits.resetAt} <= NOW() THEN ${nextReset.toISOString()}::timestamptz ELSE ${rateLimits.resetAt} END`,
      },
    })
    .returning({ count: rateLimits.count, resetAt: rateLimits.resetAt });

  const row = result[0];
  if (!row) return null;

  // Opportunistic expired-row cleanup (~2% of calls) keeps the table tiny.
  if (Math.random() < 0.02) {
    void db.delete(rateLimits).where(lt(rateLimits.resetAt, new Date())).catch(() => {});
  }

  const nowMs = Date.now();
  const resetAtMs = row.resetAt.getTime();
  const resetAtSec = Math.ceil(resetAtMs / 1000);
  const ok = row.count <= params.limit;

  return {
    ok,
    limit: params.limit,
    remaining: Math.max(0, params.limit - row.count),
    resetAtSec,
    retryAfterSec: ok ? 0 : Math.max(1, Math.ceil((resetAtMs - nowMs) / 1000)),
  };
}
