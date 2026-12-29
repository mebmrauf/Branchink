import { NextRequest, NextResponse } from "next/server";
import { verifyRegistrationResponse, type RegistrationResponseJSON } from "@simplewebauthn/server";
import { z } from "zod";
import { getPublicAppUrl, verifySameOriginRequest } from "@branchink/core";
import { getDb, isDatabaseConfigured, userPasskeys } from "@branchink/db";
import {
  clearSignedTempCookie,
  getCurrentWebSession,
  readSignedTempCookie,
  WEBAUTHN_CHALLENGE_COOKIE,
} from "@/lib/session";
import { getWebAuthnConfig } from "@/lib/webauthn";

const registerVerifySchema = z.object({
  name: z.string().trim().min(1).max(60).default("Passkey"),
  response: z.any(),
});

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function POST(request: NextRequest) {
  if (!verifySameOriginRequest(request, getPublicAppUrl())) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Unavailable right now." }, { status: 503 });
  }
  const session = await getCurrentWebSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = registerVerifySchema.safeParse(body);
  if (!parsed.success || !parsed.data.response) {
    return NextResponse.json({ error: "Invalid passkey payload." }, { status: 400 });
  }

  const challengeData = await readSignedTempCookie<{
    kind: string;
    sub: string;
    challenge: string;
  }>(request.cookies.get(WEBAUTHN_CHALLENGE_COOKIE)?.value);

  if (
    !challengeData ||
    challengeData.kind !== "register" ||
    challengeData.sub !== session.sub ||
    !challengeData.challenge
  ) {
    return NextResponse.json({ error: "Passkey challenge expired. Please try again." }, { status: 400 });
  }

  const { rpID, expectedOrigin } = getWebAuthnConfig(request);
  let verification;
  try {
    verification = await verifyRegistrationResponse({
      response: parsed.data.response as RegistrationResponseJSON,
      expectedChallenge: challengeData.challenge,
      expectedOrigin,
      expectedRPID: rpID,
      requireUserVerification: false,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not verify passkey." },
      { status: 400 }
    );
  }

  if (!verification.verified || !verification.registrationInfo) {
    return NextResponse.json({ error: "Passkey registration was not verified." }, { status: 400 });
  }

  const { credential, credentialDeviceType, credentialBackedUp } = verification.registrationInfo;
  const db = getDb();
  await db.insert(userPasskeys).values({
    id: credential.id,
    userId: session.sub,
    name: parsed.data.name,
    publicKey: bytesToBase64Url(credential.publicKey),
    counter: credential.counter,
    deviceType: credentialDeviceType,
    backedUp: credentialBackedUp,
    transports: Array.isArray(credential.transports) ? credential.transports : [],
  });

  const response = NextResponse.json({
    ok: true,
    passkey: {
      id: credential.id,
      name: parsed.data.name,
      deviceType: credentialDeviceType,
      backedUp: credentialBackedUp,
      createdAt: new Date().toISOString(),
      lastUsedAt: null,
    },
  });
  const cleared = clearSignedTempCookie(WEBAUTHN_CHALLENGE_COOKIE);
  response.cookies.set(cleared.name, cleared.value, cleared.options);
  return response;
}
