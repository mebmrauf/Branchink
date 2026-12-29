import { NextRequest, NextResponse } from "next/server";
import { generateRegistrationOptions } from "@simplewebauthn/server";
import { eq } from "drizzle-orm";
import { getPublicAppUrl, verifySameOriginRequest } from "@branchink/core";
import { getDb, isDatabaseConfigured, userPasskeys } from "@branchink/db";
import {
  createSignedTempCookie,
  getCurrentWebSession,
  WEBAUTHN_CHALLENGE_COOKIE,
} from "@/lib/session";
import { getWebAuthnConfig } from "@/lib/webauthn";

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

  let attachment: "platform" | "cross-platform" | undefined;
  try {
    const body = (await request.json()) as { attachment?: string };
    if (body?.attachment === "platform" || body?.attachment === "cross-platform") {
      attachment = body.attachment;
    }
  } catch {
    // Empty body is valid.
  }

  const db = getDb();
  const existing = await db
    .select({ id: userPasskeys.id, transports: userPasskeys.transports })
    .from(userPasskeys)
    .where(eq(userPasskeys.userId, session.sub))
    .limit(20);

  const { rpName, rpID } = getWebAuthnConfig(request);
  const options = await generateRegistrationOptions({
    rpName,
    rpID,
    userName: session.email,
    userDisplayName: session.handle ? `@${session.handle}` : session.email,
    userID: new TextEncoder().encode(session.sub),
    attestationType: "none",
    excludeCredentials: existing.map((cred) => ({
      id: cred.id,
      transports: Array.isArray(cred.transports)
        ? (cred.transports as AuthenticatorTransport[])
        : undefined,
    })),
    authenticatorSelection: {
      ...(attachment ? { authenticatorAttachment: attachment } : {}),
      residentKey: "preferred",
      userVerification: "preferred",
    },
  });

  const challengeCookie = await createSignedTempCookie(
    WEBAUTHN_CHALLENGE_COOKIE,
    { kind: "register", sub: session.sub, challenge: options.challenge },
    300
  );
  const response = NextResponse.json(options);
  response.cookies.set(challengeCookie.name, challengeCookie.value, challengeCookie.options);
  return response;
}
