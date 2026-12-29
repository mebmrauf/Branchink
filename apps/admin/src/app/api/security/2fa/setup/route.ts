import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import {
  buildOtpauthUri,
  generateTotpSecret,
  verifySameOriginRequest,
} from "@branchink/core";
import {
  ADMIN_2FA_SETUP_COOKIE,
  createAdminTempCookie,
  getCurrentAdminSession,
} from "@/lib/admin-auth";

export async function POST(request: NextRequest) {
  if (!verifySameOriginRequest(request, process.env.NEXT_PUBLIC_ADMIN_URL)) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }
  const session = await getCurrentAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  }

  const secret = generateTotpSecret();
  const otpauthUri = buildOtpauthUri({
    secret,
    email: session.email,
    issuer: "BranchInk Admin",
  });
  const qrSvg = await QRCode.toString(otpauthUri, {
    type: "svg",
    margin: 1,
    width: 192,
    color: { dark: "#111827", light: "#ffffff" },
  });

  const setupCookie = await createAdminTempCookie(
    ADMIN_2FA_SETUP_COOKIE,
    { email: session.email, secret },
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
