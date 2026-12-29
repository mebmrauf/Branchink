import { NextRequest, NextResponse } from "next/server";
import { generateRegistrationOptions } from "@simplewebauthn/server";
import { eq } from "drizzle-orm";
import { verifySameOriginRequest } from "@branchink/core";
import { adminPasskeys, getDb, isDatabaseConfigured } from "@branchink/db";
import {
  ADMIN_WEBAUTHN_COOKIE,
  createAdminTempCookie,
  getCurrentAdminSession,
} from "@/lib/admin-auth";
import { getAdminWebAuthnConfig } from "@/lib/webauthn";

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

  let attachment: "platform" | "cross-platform" | undefined;
  try {
    const body = (await request.json()) as { attachment?: string };
    if (body?.attachment === "platform" || body?.attachment === "cross-platform") {
      attachment = body.attachment;
    }
  } catch {
    // Empty body is valid.
  }

  const db = getDb(dbUrl);
  const existing = await db
    .select({ id: adminPasskeys.id, transports: adminPasskeys.transports })
    .from(adminPasskeys)
    .where(eq(adminPasskeys.adminEmail, session.email))
    .limit(20);

  const { rpName, rpID } = getAdminWebAuthnConfig(request);
  const options = await generateRegistrationOptions({
    rpName,
    rpID,
    userName: session.email,
    userDisplayName: `Admin (${session.email})`,
    userID: new TextEncoder().encode(`admin:${session.email}`),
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

  const challengeCookie = await createAdminTempCookie(
    ADMIN_WEBAUTHN_COOKIE,
    { kind: "register", email: session.email, challenge: options.challenge },
    300
  );
  const response = NextResponse.json(options);
  response.cookies.set(challengeCookie.name, challengeCookie.value, challengeCookie.options);
  return response;
}
