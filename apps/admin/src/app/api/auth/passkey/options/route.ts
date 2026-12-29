import { NextRequest, NextResponse } from "next/server";
import { generateAuthenticationOptions } from "@simplewebauthn/server";
import { RATE_LIMIT_POLICIES, verifySameOriginRequest } from "@branchink/core";
import { ADMIN_WEBAUTHN_COOKIE, createAdminTempCookie } from "@/lib/admin-auth";
import { enforceAdminRateLimit } from "@/lib/rate-limit";
import { getAdminWebAuthnConfig } from "@/lib/webauthn";

export async function POST(request: NextRequest) {
  if (!verifySameOriginRequest(request, process.env.NEXT_PUBLIC_ADMIN_URL)) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }
  const limited = await enforceAdminRateLimit(request, RATE_LIMIT_POLICIES.authAdminLogin);
  if (limited) return limited;

  const { rpID } = getAdminWebAuthnConfig(request);
  const options = await generateAuthenticationOptions({
    rpID,
    userVerification: "preferred",
  });

  const challengeCookie = await createAdminTempCookie(
    ADMIN_WEBAUTHN_COOKIE,
    { kind: "auth", challenge: options.challenge },
    300
  );
  const response = NextResponse.json(options);
  response.cookies.set(challengeCookie.name, challengeCookie.value, challengeCookie.options);
  return response;
}
