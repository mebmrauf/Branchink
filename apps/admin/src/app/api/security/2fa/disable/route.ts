import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import {
  decryptSecret,
  hashRecoveryCode,
  sha256Hex,
  verifySameOriginRequest,
  verifyTotpCode,
} from "@branchink/core";
import { adminSecurity, auditLogs, getDb, isDatabaseConfigured } from "@branchink/db";
import { getAdminSessionSecret, getCurrentAdminSession } from "@/lib/admin-auth";

export async function POST(request: NextRequest) {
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

  let body: { code?: string };
  try {
    body = (await request.json()) as { code?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const code = (body.code ?? "").trim();
  if (!code) {
    return NextResponse.json({ error: "Enter a 6-digit code or recovery code to disable 2FA." }, { status: 400 });
  }

  const db = getDb(dbUrl);
  const [sec] = await db
    .select()
    .from(adminSecurity)
    .where(eq(adminSecurity.email, session.email))
    .limit(1);

  if (!sec || !sec.totpEnabled || !sec.totpSecretEnc) {
    return NextResponse.json({ error: "2FA is already disabled." }, { status: 400 });
  }

  const secret = await decryptSecret(sec.totpSecretEnc, getAdminSessionSecret());
  let verified = secret ? await verifyTotpCode(secret, code) : false;
  if (!verified && sec.totpRecoveryHashes.length > 0) {
    const hash = await hashRecoveryCode(code);
    verified = sec.totpRecoveryHashes.includes(hash);
  }
  if (!verified) {
    return NextResponse.json({ error: "Invalid verification code." }, { status: 401 });
  }

  await db
    .update(adminSecurity)
    .set({
      totpEnabled: false,
      totpSecretEnc: null,
      totpRecoveryHashes: [],
      updatedAt: new Date(),
    })
    .where(eq(adminSecurity.email, session.email));

  const ipHash = await sha256Hex(request.headers.get("cf-connecting-ip") ?? "unknown");
  await db.insert(auditLogs).values({
    id: crypto.randomUUID(),
    actorId: session.sub,
    actorEmail: session.email,
    surface: "admin",
    action: "admin.2fa_disabled",
    targetType: "session",
    targetId: "admin-portal",
    reason: "Disabled two-factor authentication",
    ipHash: ipHash.slice(0, 16),
  });

  return NextResponse.json({ ok: true });
}
