import { NextRequest, NextResponse } from "next/server";
import {
  encryptSecret,
  generateRecoveryCodes,
  hashRecoveryCode,
  sha256Hex,
  verifySameOriginRequest,
  verifyTotpCode,
} from "@branchink/core";
import { adminSecurity, auditLogs, getDb, isDatabaseConfigured } from "@branchink/db";
import {
  ADMIN_2FA_SETUP_COOKIE,
  clearAdminTempCookie,
  getAdminSessionSecret,
  getCurrentAdminSession,
  readAdminTempCookie,
} from "@/lib/admin-auth";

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
    return NextResponse.json({ error: "Enter the 6-digit code from your authenticator app." }, { status: 400 });
  }

  const setupData = await readAdminTempCookie<{ email: string; secret: string }>(
    request.cookies.get(ADMIN_2FA_SETUP_COOKIE)?.value
  );
  if (!setupData || setupData.email !== session.email || !setupData.secret) {
    return NextResponse.json({ error: "2FA setup session expired. Start again." }, { status: 400 });
  }

  const ok = await verifyTotpCode(setupData.secret, code);
  if (!ok) {
    return NextResponse.json({ error: "Invalid 6-digit code. Check your clock and try again." }, { status: 400 });
  }

  const secretEnc = await encryptSecret(setupData.secret, getAdminSessionSecret());
  const recoveryCodes = generateRecoveryCodes(8);
  const recoveryHashes = await Promise.all(
    recoveryCodes.map((c) => hashRecoveryCode(c))
  );

  const db = getDb(dbUrl);
  await db
    .insert(adminSecurity)
    .values({
      email: session.email,
      totpEnabled: true,
      totpSecretEnc: secretEnc,
      totpRecoveryHashes: recoveryHashes,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: adminSecurity.email,
      set: {
        totpEnabled: true,
        totpSecretEnc: secretEnc,
        totpRecoveryHashes: recoveryHashes,
        updatedAt: new Date(),
      },
    });

  const ipHash = await sha256Hex(request.headers.get("cf-connecting-ip") ?? "unknown");
  await db.insert(auditLogs).values({
    id: crypto.randomUUID(),
    actorId: session.sub,
    actorEmail: session.email,
    surface: "admin",
    action: "admin.2fa_enabled",
    targetType: "session",
    targetId: "admin-portal",
    reason: "Enabled two-factor authentication",
    ipHash: ipHash.slice(0, 16),
  });

  const response = NextResponse.json({ ok: true, recoveryCodes });
  const cleared = clearAdminTempCookie(ADMIN_2FA_SETUP_COOKIE);
  response.cookies.set(cleared.name, cleared.value, cleared.options);
  return response;
}
