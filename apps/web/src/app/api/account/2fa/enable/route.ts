import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import {
  encryptSecret,
  generateRecoveryCodes,
  getPublicAppUrl,
  hashRecoveryCode,
  verifySameOriginRequest,
  verifyTotpCode,
} from "@branchink/core";
import { getDb, isDatabaseConfigured, users } from "@branchink/db";
import {
  clearSignedTempCookie,
  getCurrentWebSession,
  getWebSessionSecret,
  readSignedTempCookie,
  TWO_FACTOR_SETUP_COOKIE,
} from "@/lib/session";

const enableSchema = z.object({
  code: z.string().trim().min(6).max(12),
});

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
  const parsed = enableSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter the 6-digit authenticator code." }, { status: 400 });
  }

  const pending = await readSignedTempCookie<{ sub: string; secret: string }>(
    request.cookies.get(TWO_FACTOR_SETUP_COOKIE)?.value
  );
  if (!pending || pending.sub !== session.sub || !pending.secret) {
    return NextResponse.json({ error: "2FA setup expired. Please start setup again." }, { status: 400 });
  }

  const valid = await verifyTotpCode(pending.secret, parsed.data.code);
  if (!valid) {
    return NextResponse.json({ error: "Incorrect 6-digit code. Check your clock and try again." }, { status: 400 });
  }

  const recoveryCodes = generateRecoveryCodes(8);
  const recoveryHashes = await Promise.all(recoveryCodes.map((c) => hashRecoveryCode(c)));
  const encrypted = await encryptSecret(pending.secret, getWebSessionSecret());

  const db = getDb();
  await db
    .update(users)
    .set({
      totpEnabled: true,
      totpSecretEnc: encrypted,
      totpRecoveryHashes: recoveryHashes,
      updatedAt: new Date(),
    })
    .where(eq(users.id, session.sub));

  const response = NextResponse.json({
    ok: true,
    enabled: true,
    recoveryCodes,
  });
  const cleared = clearSignedTempCookie(TWO_FACTOR_SETUP_COOKIE);
  response.cookies.set(cleared.name, cleared.value, cleared.options);
  return response;
}
