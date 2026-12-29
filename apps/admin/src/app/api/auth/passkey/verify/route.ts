import { NextRequest, NextResponse } from "next/server";
import { verifyAuthenticationResponse, type AuthenticationResponseJSON } from "@simplewebauthn/server";
import { eq } from "drizzle-orm";
import { RATE_LIMIT_POLICIES, sha256Hex, verifySameOriginRequest } from "@branchink/core";
import { adminPasskeys, auditLogs, getDb, isDatabaseConfigured } from "@branchink/db";
import {
  ADMIN_WEBAUTHN_COOKIE,
  clearAdminTempCookie,
  createAdminSessionCookie,
  getAdminEnvCredentials,
  readAdminTempCookie,
} from "@/lib/admin-auth";
import { enforceAdminRateLimit } from "@/lib/rate-limit";
import { base64UrlToBytes, getAdminWebAuthnConfig } from "@/lib/webauthn";

export async function POST(request: NextRequest) {
  if (!verifySameOriginRequest(request, process.env.NEXT_PUBLIC_ADMIN_URL)) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }
  const limited = await enforceAdminRateLimit(request, RATE_LIMIT_POLICIES.authAdminLogin);
  if (limited) return limited;

  const envCreds = getAdminEnvCredentials();
  if (!envCreds) {
    return NextResponse.json({ error: "Admin sign-in is temporarily unavailable." }, { status: 503 });
  }

  const dbUrl = process.env.ADMIN_DATABASE_URL || process.env.DATABASE_URL;
  if (!isDatabaseConfigured(dbUrl)) {
    return NextResponse.json({ error: "Service unavailable." }, { status: 503 });
  }

  let body: { response?: AuthenticationResponseJSON };
  try {
    body = (await request.json()) as { response?: AuthenticationResponseJSON };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  if (!body?.response?.id) {
    return NextResponse.json({ error: "Invalid passkey assertion." }, { status: 400 });
  }

  const challengeData = await readAdminTempCookie<{ kind: string; challenge: string }>(
    request.cookies.get(ADMIN_WEBAUTHN_COOKIE)?.value
  );
  if (!challengeData || challengeData.kind !== "auth" || !challengeData.challenge) {
    return NextResponse.json({ error: "Passkey challenge expired. Please try again." }, { status: 401 });
  }

  const db = getDb(dbUrl);
  const [passkey] = await db
    .select()
    .from(adminPasskeys)
    .where(eq(adminPasskeys.id, body.response.id))
    .limit(1);

  if (!passkey || passkey.adminEmail !== envCreds.email) {
    return NextResponse.json({ error: "Passkey not recognized." }, { status: 401 });
  }

  const { rpID, expectedOrigin } = getAdminWebAuthnConfig(request);
  let verification;
  try {
    verification = await verifyAuthenticationResponse({
      response: body.response,
      expectedChallenge: challengeData.challenge,
      expectedOrigin,
      expectedRPID: rpID,
      credential: {
        id: passkey.id,
        publicKey: base64UrlToBytes(passkey.publicKey),
        counter: passkey.counter,
        transports: Array.isArray(passkey.transports)
          ? (passkey.transports as AuthenticatorTransport[])
          : undefined,
      },
      requireUserVerification: false,
    });
  } catch {
    return NextResponse.json({ error: "Passkey verification failed." }, { status: 401 });
  }

  if (!verification.verified) {
    return NextResponse.json({ error: "Passkey verification failed." }, { status: 401 });
  }

  await db
    .update(adminPasskeys)
    .set({
      counter: verification.authenticationInfo.newCounter,
      lastUsedAt: new Date(),
    })
    .where(eq(adminPasskeys.id, passkey.id));

  const ipHash = await sha256Hex(request.headers.get("cf-connecting-ip") ?? "unknown");
  await db.insert(auditLogs).values({
    id: crypto.randomUUID(),
    actorId: "env-admin",
    actorEmail: envCreds.email,
    surface: "admin",
    action: "admin.login",
    targetType: "session",
    targetId: "admin-portal",
    reason: `Successful admin sign-in with passkey (${passkey.name})`,
    ipHash: ipHash.slice(0, 16),
  });

  const response = NextResponse.json({ ok: true });
  const cleared = clearAdminTempCookie(ADMIN_WEBAUTHN_COOKIE);
  response.cookies.set(cleared.name, cleared.value, cleared.options);
  const cookie = await createAdminSessionCookie(envCreds.email);
  response.cookies.set(cookie.name, cookie.value, cookie.options);
  return response;
}
