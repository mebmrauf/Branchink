import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import {
  decryptSecret,
  hashRecoveryCode,
  RATE_LIMIT_POLICIES,
  sha256Hex,
  verifySameOriginRequest,
  verifyTotpCode,
} from "@branchink/core";
import { adminSecurity, auditLogs, getDb, isDatabaseConfigured } from "@branchink/db";
import {
  ADMIN_2FA_PENDING_COOKIE,
  clearAdminTempCookie,
  createAdminSessionCookie,
  getAdminSessionSecret,
  readAdminTempCookie,
} from "@/lib/admin-auth";
import { enforceAdminRateLimit } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  if (!verifySameOriginRequest(request, process.env.NEXT_PUBLIC_ADMIN_URL)) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }
  const limited = await enforceAdminRateLimit(request, RATE_LIMIT_POLICIES.authAdminLogin);
  if (limited) return limited;

  const dbUrl = process.env.ADMIN_DATABASE_URL || process.env.DATABASE_URL;
  if (!isDatabaseConfigured(dbUrl)) {
    return NextResponse.json({ error: "Service unavailable." }, { status: 503 });
  }

  let body: { code?: string };
  try {
    body = (await request.json()) as { code?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const rawCode = (body.code ?? "").trim();
  if (!rawCode) {
    return NextResponse.json({ error: "Enter your 6-digit code or recovery code." }, { status: 400 });
  }

  const pending = await readAdminTempCookie<{ email: string }>(
    request.cookies.get(ADMIN_2FA_PENDING_COOKIE)?.value
  );
  if (!pending?.email) {
    return NextResponse.json({ error: "Sign-in session expired. Enter your password again." }, { status: 401 });
  }

  const db = getDb(dbUrl);
  const [sec] = await db
    .select()
    .from(adminSecurity)
    .where(eq(adminSecurity.email, pending.email))
    .limit(1);

  if (!sec || !sec.totpEnabled || !sec.totpSecretEnc) {
    return NextResponse.json({ error: "Two-factor authentication is not active." }, { status: 400 });
  }

  const ipHash = await sha256Hex(request.headers.get("cf-connecting-ip") ?? "unknown");
  const secret = await decryptSecret(sec.totpSecretEnc, getAdminSessionSecret());
  let verified = secret ? await verifyTotpCode(secret, rawCode) : false;

  if (!verified && sec.totpRecoveryHashes.length > 0) {
    const candidateHash = await hashRecoveryCode(rawCode);
    const idx = sec.totpRecoveryHashes.indexOf(candidateHash);
    if (idx !== -1) {
      verified = true;
      const nextHashes = [...sec.totpRecoveryHashes];
      nextHashes.splice(idx, 1);
      await db
        .update(adminSecurity)
        .set({ totpRecoveryHashes: nextHashes, updatedAt: new Date() })
        .where(eq(adminSecurity.email, pending.email));
    }
  }

  if (!verified) {
    await db.insert(auditLogs).values({
      id: crypto.randomUUID(),
      actorId: "env-admin",
      actorEmail: pending.email,
      surface: "admin",
      action: "admin.login_failed",
      targetType: "session",
      targetId: "admin-portal",
      reason: "Invalid 2FA verification code",
      ipHash: ipHash.slice(0, 16),
    });
    return NextResponse.json({ error: "Invalid verification code." }, { status: 401 });
  }

  await db.insert(auditLogs).values({
    id: crypto.randomUUID(),
    actorId: "env-admin",
    actorEmail: pending.email,
    surface: "admin",
    action: "admin.login",
    targetType: "session",
    targetId: "admin-portal",
    reason: "Successful admin sign-in with 2FA",
    ipHash: ipHash.slice(0, 16),
  });

  const response = NextResponse.json({ ok: true });
  const cleared = clearAdminTempCookie(ADMIN_2FA_PENDING_COOKIE);
  response.cookies.set(cleared.name, cleared.value, cleared.options);
  const cookie = await createAdminSessionCookie(pending.email);
  response.cookies.set(cookie.name, cookie.value, cookie.options);
  return response;
}
