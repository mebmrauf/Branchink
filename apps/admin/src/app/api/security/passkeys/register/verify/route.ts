import { NextRequest, NextResponse } from "next/server";
import { verifyRegistrationResponse, type RegistrationResponseJSON } from "@simplewebauthn/server";
import { sha256Hex, verifySameOriginRequest } from "@branchink/core";
import { adminPasskeys, auditLogs, getDb, isDatabaseConfigured } from "@branchink/db";
import {
  ADMIN_WEBAUTHN_COOKIE,
  clearAdminTempCookie,
  getCurrentAdminSession,
  readAdminTempCookie,
} from "@/lib/admin-auth";
import { bytesToBase64Url, getAdminWebAuthnConfig } from "@/lib/webauthn";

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

  let body: { name?: string; response?: RegistrationResponseJSON };
  try {
    body = (await request.json()) as { name?: string; response?: RegistrationResponseJSON };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  if (!body?.response?.id) {
    return NextResponse.json({ error: "Invalid passkey response." }, { status: 400 });
  }

  const challengeData = await readAdminTempCookie<{
    kind: string;
    email: string;
    challenge: string;
  }>(request.cookies.get(ADMIN_WEBAUTHN_COOKIE)?.value);
  if (
    !challengeData ||
    challengeData.kind !== "register" ||
    challengeData.email !== session.email ||
    !challengeData.challenge
  ) {
    return NextResponse.json({ error: "Passkey registration challenge expired." }, { status: 400 });
  }

  const { rpID, expectedOrigin } = getAdminWebAuthnConfig(request);
  let verification;
  try {
    verification = await verifyRegistrationResponse({
      response: body.response,
      expectedChallenge: challengeData.challenge,
      expectedOrigin,
      expectedRPID: rpID,
      requireUserVerification: false,
    });
  } catch {
    return NextResponse.json({ error: "Could not verify passkey registration." }, { status: 400 });
  }

  if (!verification.verified || !verification.registrationInfo) {
    return NextResponse.json({ error: "Passkey registration was not verified." }, { status: 400 });
  }

  const info = verification.registrationInfo;
  const label = (body.name ?? "Admin Passkey").trim().slice(0, 60) || "Admin Passkey";
  const transports = Array.isArray(body.response.response.transports)
    ? body.response.response.transports
    : [];

  const db = getDb(dbUrl);
  const now = new Date();
  await db.insert(adminPasskeys).values({
    id: info.credential.id,
    adminEmail: session.email,
    name: label,
    publicKey: bytesToBase64Url(info.credential.publicKey),
    counter: info.credential.counter,
    deviceType: info.credentialDeviceType ?? null,
    backedUp: Boolean(info.credentialBackedUp),
    transports,
    createdAt: now,
  });

  const ipHash = await sha256Hex(request.headers.get("cf-connecting-ip") ?? "unknown");
  await db.insert(auditLogs).values({
    id: crypto.randomUUID(),
    actorId: session.sub,
    actorEmail: session.email,
    surface: "admin",
    action: "admin.passkey_added",
    targetType: "session",
    targetId: info.credential.id,
    reason: `Added admin passkey (${label})`,
    ipHash: ipHash.slice(0, 16),
  });

  const response = NextResponse.json({
    ok: true,
    passkey: {
      id: info.credential.id,
      name: label,
      deviceType: info.credentialDeviceType ?? null,
      backedUp: Boolean(info.credentialBackedUp),
      createdAt: now.toISOString(),
      lastUsedAt: null,
    },
  });
  const cleared = clearAdminTempCookie(ADMIN_WEBAUTHN_COOKIE);
  response.cookies.set(cleared.name, cleared.value, cleared.options);
  return response;
}
