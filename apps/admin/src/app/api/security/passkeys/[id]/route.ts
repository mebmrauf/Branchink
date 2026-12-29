import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { sha256Hex, verifySameOriginRequest } from "@branchink/core";
import { adminPasskeys, auditLogs, getDb, isDatabaseConfigured } from "@branchink/db";
import { getCurrentAdminSession } from "@/lib/admin-auth";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifySameOriginRequest(request, process.env.NEXT_PUBLIC_ADMIN_URL)) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }
  const session = await getCurrentAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  }
  const dbUrl = process.env.ADMIN_DATABASE_URL || process.env.DATABASE_URL;
  if (!isDatabaseConfigured(dbUrl)) {
    return NextResponse.json({ error: "Database unavailable." }, { status: 503 });
  }

  const { id } = await context.params;
  const db = getDb(dbUrl);
  const deleted = await db
    .delete(adminPasskeys)
    .where(and(eq(adminPasskeys.id, id), eq(adminPasskeys.adminEmail, session.email)))
    .returning({ id: adminPasskeys.id, name: adminPasskeys.name });

  if (deleted.length === 0) {
    return NextResponse.json({ error: "Passkey not found." }, { status: 404 });
  }

  const ipHash = await sha256Hex(request.headers.get("cf-connecting-ip") ?? "unknown");
  await db.insert(auditLogs).values({
    id: crypto.randomUUID(),
    actorId: session.sub,
    actorEmail: session.email,
    surface: "admin",
    action: "admin.passkey_removed",
    targetType: "session",
    targetId: id,
    reason: `Removed admin passkey (${deleted[0]?.name ?? "Passkey"})`,
    ipHash: ipHash.slice(0, 16),
  });

  return NextResponse.json({ ok: true });
}
