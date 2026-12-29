import { and, asc, eq, lte } from "drizzle-orm";
import {
  computeEmailBackoffMs,
  EMAIL_MAX_ATTEMPTS,
  sendEmailMessage,
  type EmailMessage,
  type EmailTransportConfig,
} from "@branchink/core";
import { getDb, isDatabaseConfigured } from "./index";
import { emailOutbox } from "./schema";

/**
 * Durable outbox pattern:
 * 1. Persist email job BEFORE contacting the provider (zero lost emails on 429/5xx).
 * 2. Attempt fast immediate send.
 * 3. On retryable failure, schedule exponential backoff for the queue/cron worker.
 */
export async function enqueueAndAttemptEmail(params: {
  kind: "verify_email" | "change_email" | "reset_password";
  message: EmailMessage;
  transport: EmailTransportConfig;
  databaseUrl?: string;
}): Promise<{ ok: boolean; queued: boolean; outboxId: string; error?: string }> {
  const outboxId = crypto.randomUUID();
  if (!isDatabaseConfigured(params.databaseUrl)) {
    const direct = await sendEmailMessage(params.message, params.transport);
    return { ok: direct.ok, queued: false, outboxId, error: direct.error };
  }

  const db = getDb(params.databaseUrl);
  await db.insert(emailOutbox).values({
    id: outboxId,
    kind: params.kind,
    recipient: params.message.to,
    subject: params.message.subject,
    html: params.message.html,
    status: "pending",
    attempts: 0,
    maxAttempts: EMAIL_MAX_ATTEMPTS,
    nextRetryAt: new Date(),
  });

  const sendResult = await sendEmailMessage(params.message, params.transport);
  if (sendResult.ok) {
    await db
      .update(emailOutbox)
      .set({
        status: "sent",
        attempts: 1,
        sentAt: new Date(),
        lastError: null,
      })
      .where(eq(emailOutbox.id, outboxId));
    return { ok: true, queued: true, outboxId };
  }

  const nextRetryAt = new Date(Date.now() + computeEmailBackoffMs(1));
  await db
    .update(emailOutbox)
    .set({
      status: sendResult.retryable === false ? "failed" : "pending",
      attempts: 1,
      nextRetryAt,
      lastError: (sendResult.error ?? "send_failed").slice(0, 300),
    })
    .where(eq(emailOutbox.id, outboxId));

  return { ok: false, queued: true, outboxId, error: sendResult.error };
}

/**
 * Processes due pending emails from the outbox (safe to call from Cron Trigger,
 * Queue consumer, or Admin retry button).
 */
export async function processEmailOutboxBatch(params: {
  transport: EmailTransportConfig;
  limit?: number;
  databaseUrl?: string;
}): Promise<{ processed: number; sent: number; retried: number; failed: number }> {
  if (!isDatabaseConfigured(params.databaseUrl)) {
    return { processed: 0, sent: 0, retried: 0, failed: 0 };
  }

  const db = getDb(params.databaseUrl);
  const batchLimit = Math.max(1, Math.min(params.limit ?? 20, 100));
  const dueRows = await db
    .select()
    .from(emailOutbox)
    .where(and(eq(emailOutbox.status, "pending"), lte(emailOutbox.nextRetryAt, new Date())))
    .orderBy(asc(emailOutbox.nextRetryAt))
    .limit(batchLimit);

  let sent = 0;
  let retried = 0;
  let failed = 0;

  for (const row of dueRows) {
    const nextAttempts = row.attempts + 1;
    const res = await sendEmailMessage(
      { to: row.recipient, subject: row.subject, html: row.html },
      params.transport
    );

    if (res.ok) {
      await db
        .update(emailOutbox)
        .set({ status: "sent", attempts: nextAttempts, sentAt: new Date(), lastError: null })
        .where(eq(emailOutbox.id, row.id));
      sent += 1;
      continue;
    }

    const permanentlyFailed = res.retryable === false || nextAttempts >= row.maxAttempts;
    await db
      .update(emailOutbox)
      .set({
        status: permanentlyFailed ? "failed" : "pending",
        attempts: nextAttempts,
        nextRetryAt: new Date(Date.now() + computeEmailBackoffMs(nextAttempts)),
        lastError: (res.error ?? "send_failed").slice(0, 300),
      })
      .where(eq(emailOutbox.id, row.id));

    if (permanentlyFailed) failed += 1;
    else retried += 1;
  }

  return { processed: dueRows.length, sent, retried, failed };
}
