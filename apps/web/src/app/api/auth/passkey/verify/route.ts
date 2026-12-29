import { NextRequest, NextResponse } from "next/server";
import { verifyAuthenticationResponse, type AuthenticationResponseJSON } from "@simplewebauthn/server";
import { eq } from "drizzle-orm";
import { getPublicAppUrl, RATE_LIMIT_POLICIES, verifySameOriginRequest } from "@branchink/core";
import { getDb, isDatabaseConfigured, userPasskeys, users } from "@branchink/db";
import { enforceWebRateLimit } from "@/lib/rate-limit";
import {
  clearSignedTempCookie,
  createWebSessionCookie,
  readSignedTempCookie,
  WEBAUTHN_CHALLENGE_COOKIE,
} from "@/lib/session";
import { getWebAuthnConfig } from "@/lib/webauthn";

function base64UrlToBytes(input: string): Uint8Array<ArrayBuffer> {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((input.length + 3) % 4);
  const binary = atob(padded);
  const buffer = new ArrayBuffer(binary.length);
  const view = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) view[i] = binary.charCodeAt(i);
  return view;
}

export async function POST(request: NextRequest) {
  if (!verifySameOriginRequest(request, getPublicAppUrl())) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }
  const limited = await enforceWebRateLimit(request, RATE_LIMIT_POLICIES.authLogin);
  if (limited) return limited;

  if (!isDatabaseConfigured()) {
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

  const challengeData = await readSignedTempCookie<{ kind: string; challenge: string }>(
    request.cookies.get(WEBAUTHN_CHALLENGE_COOKIE)?.value
  );
  if (!challengeData || challengeData.kind !== "auth" || !challengeData.challenge) {
    return NextResponse.json({ error: "Passkey challenge expired. Please try again." }, { status: 401 });
  }

  const db = getDb();
  const [passkey] = await db
    .select()
    .from(userPasskeys)
    .where(eq(userPasskeys.id, body.response.id))
    .limit(1);

  if (!passkey) {
    return NextResponse.json({ error: "Passkey not recognized." }, { status: 401 });
  }

  const [user] = await db
    .select({
      id: users.id,
      email: users.email,
      handle: users.handle,
      name: users.name,
      role: users.role,
      status: users.status,
      emailVerified: users.emailVerified,
    })
    .from(users)
    .where(eq(users.id, passkey.userId))
    .limit(1);

  if (!user || user.status !== "active") {
    return NextResponse.json({ error: "Account is unavailable." }, { status: 403 });
  }

  const { rpID, expectedOrigin } = getWebAuthnConfig(request);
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
    .update(userPasskeys)
    .set({
      counter: verification.authenticationInfo.newCounter,
      lastUsedAt: new Date(),
    })
    .where(eq(userPasskeys.id, passkey.id));

  const response = NextResponse.json({
    ok: true,
    user: {
      id: user.id,
      handle: user.handle,
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
      role: user.role,
    },
  });
  const cleared = clearSignedTempCookie(WEBAUTHN_CHALLENGE_COOKIE);
  response.cookies.set(cleared.name, cleared.value, cleared.options);
  const cookie = await createWebSessionCookie(
    { id: user.id, email: user.email, handle: user.handle, role: user.role },
    request
  );
  response.cookies.set(cookie.name, cookie.value, cookie.options);
  return response;
}
