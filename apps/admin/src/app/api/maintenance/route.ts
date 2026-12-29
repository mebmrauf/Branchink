import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { RATE_LIMIT_POLICIES, sha256Hex, verifySameOriginRequest } from "@branchink/core";
import {
  auditLogs,
  getDb,
  isDatabaseConfigured,
  processEmailOutboxBatch,
  runMaintenanceCleanup,
} from "@branchink/db";
import { getCurrentAdminSession } from "@/lib/admin-auth";
import { enforceAdminRateLimit } from "@/lib/rate-limit";

const maintenanceSchema = z.object({
  action: z.enum(["retry_outbox", "cleanup_expired"]),
});

export async function POST(request: NextRequest) {
  if (!verifySameOriginRequest(request, process.env.NEXT_PUBLIC_ADMIN_URL)) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }
  const session = await getCurrentAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  }
  const limited = await enforceAdminRateLimit(request, RATE_LIMIT_POLICIES.adminModeration);
  if (limited) return limited;

  const dbUrl = process.env.ADMIN_DATABASE_URL || process.env.DATABASE_URL;
  if (!isDatabaseConfigured(dbUrl)) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = maintenanceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid maintenance action." }, { status: 400 });
  }

  const ipHash = await sha256Hex(request.headers.get("cf-connecting-ip") ?? "unknown");
  const db = getDb(dbUrl);

  if (parsed.data.action === "retry_outbox") {
    const summary = await processEmailOutboxBatch({
      databaseUrl: dbUrl,
      limit: 25,
      transport: {
        apiKey: process.env.RESEND_API_KEY ?? "",
        from: process.env.RESEND_FROM_EMAIL ?? "",
      },
    });
    await db.insert(auditLogs).values({
      id: crypto.randomUUID(),
      actorId: session.sub,
      actorEmail: session.email,
      surface: "admin",
      action: "maintenance.retry_outbox",
      targetType: "email_outbox",
      targetId: "batch",
      reason: `Processed ${summary.processed}: ${summary.sent} sent, ${summary.retried} retried, ${summary.failed} failed`,
      ipHash: ipHash.slice(0, 16),
    });
    return NextResponse.json({ ok: true, summary });
  }

  const cleanup = await runMaintenanceCleanup(dbUrl);
  await db.insert(auditLogs).values({
    id: crypto.randomUUID(),
    actorId: session.sub,
    actorEmail: session.email,
    surface: "admin",
    action: "maintenance.cleanup_expired",
    targetType: "database",
    targetId: "expired_rows",
    reason: `Purged ${cleanup.expiredVerificationTokens} verify tokens, ${cleanup.expiredResetTokens} reset tokens, ${cleanup.expiredRateLimits} rate buckets, ${cleanup.oldSentEmails} old emails`,
    ipHash: ipHash.slice(0, 16),
  });
  return NextResponse.json({ ok: true, cleanup });
}
