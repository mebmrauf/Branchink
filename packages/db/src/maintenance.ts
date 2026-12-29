import { and, eq, lt, sql } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "./index";
import { emailOutbox, emailVerificationTokens, passwordResetTokens, rateLimits } from "./schema";

/**
 * Removes expired auth tokens, expired rate-limit buckets, and old sent outbox jobs.
 * Designed to be triggered daily by a Cloudflare Cron Trigger or the Admin Console.
 */
export async function runMaintenanceCleanup(databaseUrl?: string): Promise<{
  expiredVerificationTokens: number;
  expiredResetTokens: number;
  expiredRateLimits: number;
  oldSentEmails: number;
}> {
  if (!isDatabaseConfigured(databaseUrl)) {
    return {
      expiredVerificationTokens: 0,
      expiredResetTokens: 0,
      expiredRateLimits: 0,
      oldSentEmails: 0,
    };
  }

  const db = getDb(databaseUrl);
  const now = new Date();
  const thirtyDaysAgo = new Date(Date.now() - 1000 * 60 * 60 * 24 * 30);

  const [vDel, pDel, rDel, eDel] = await Promise.all([
    db
      .delete(emailVerificationTokens)
      .where(lt(emailVerificationTokens.expiresAt, now))
      .returning({ id: emailVerificationTokens.id }),
    db
      .delete(passwordResetTokens)
      .where(lt(passwordResetTokens.expiresAt, now))
      .returning({ id: passwordResetTokens.id }),
    db
      .delete(rateLimits)
      .where(lt(rateLimits.resetAt, now))
      .returning({ key: rateLimits.key }),
    db
      .delete(emailOutbox)
      .where(and(eq(emailOutbox.status, "sent"), lt(emailOutbox.sentAt, thirtyDaysAgo)))
      .returning({ id: emailOutbox.id }),
  ]);

  return {
    expiredVerificationTokens: vDel.length,
    expiredResetTokens: pDel.length,
    expiredRateLimits: rDel.length,
    oldSentEmails: eDel.length,
  };
}

export async function getOutboxStats(databaseUrl?: string): Promise<{
  pending: number;
  sent: number;
  failed: number;
}> {
  if (!isDatabaseConfigured(databaseUrl)) return { pending: 0, sent: 0, failed: 0 };

  const db = getDb(databaseUrl);
  const rows = await db
    .select({
      status: emailOutbox.status,
      count: sql<number>`count(*)::int`,
    })
    .from(emailOutbox)
    .groupBy(emailOutbox.status);

  const map = new Map(rows.map((r) => [r.status, r.count]));
  return {
    pending: map.get("pending") ?? 0,
    sent: map.get("sent") ?? 0,
    failed: map.get("failed") ?? 0,
  };
}
