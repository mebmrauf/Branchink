import { NextRequest, NextResponse } from "next/server";
import { generateAuthenticationOptions } from "@simplewebauthn/server";
import { getPublicAppUrl, RATE_LIMIT_POLICIES, verifySameOriginRequest } from "@branchink/core";
import { enforceWebRateLimit } from "@/lib/rate-limit";
import { createSignedTempCookie, WEBAUTHN_CHALLENGE_COOKIE } from "@/lib/session";
import { getWebAuthnConfig } from "@/lib/webauthn";

export async function POST(request: NextRequest) {
  if (!verifySameOriginRequest(request, getPublicAppUrl())) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }
  const limited = await enforceWebRateLimit(request, RATE_LIMIT_POLICIES.authLogin);
  if (limited) return limited;

  const { rpID } = getWebAuthnConfig(request);
  const options = await generateAuthenticationOptions({
    rpID,
    userVerification: "preferred",
  });

  const challengeCookie = await createSignedTempCookie(
    WEBAUTHN_CHALLENGE_COOKIE,
    { kind: "auth", challenge: options.challenge },
    300
  );
  const response = NextResponse.json(options);
  response.cookies.set(challengeCookie.name, challengeCookie.value, challengeCookie.options);
  return response;
}
