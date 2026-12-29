import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import {
  buildOtpauthUri,
  generateTotpSecret,
  getPublicAppUrl,
  verifySameOriginRequest,
} from "@branchink/core";
import {
  createSignedTempCookie,
  getCurrentWebSession,
  TWO_FACTOR_SETUP_COOKIE,
} from "@/lib/session";

export async function POST(request: NextRequest) {
  if (!verifySameOriginRequest(request, getPublicAppUrl())) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }
  const session = await getCurrentWebSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  const secret = generateTotpSecret();
  const otpauthUri = buildOtpauthUri({ secret, email: session.email, issuer: "BranchInk" });
  const qrSvg = await QRCode.toString(otpauthUri, {
    type: "svg",
    margin: 1,
    width: 192,
    color: { dark: "#111827", light: "#ffffff" },
  });

  const setupCookie = await createSignedTempCookie(
    TWO_FACTOR_SETUP_COOKIE,
    { sub: session.sub, secret },
    600
  );
  const response = NextResponse.json({
    ok: true,
    secret,
    otpauthUri,
    qrSvg,
  });
  response.cookies.set(setupCookie.name, setupCookie.value, setupCookie.options);
  return response;
}
