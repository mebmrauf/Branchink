import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import {
  constantTimeEqual,
  decryptSecret,
  getPublicAppUrl,
  hashRecoveryCode,
  verifySameOriginRequest,
  verifyTotpCode,
} from "@branchink/core";
import { getDb, isDatabaseConfigured, users } from "@branchink/db";
import { getCurrentWebSession, getWebSessionSecret } from "@/lib/session";

const disableSchema = z.object({
  code: z.string().trim().min(6).max(20),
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
  const parsed = disableSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a 6-digit code or recovery code." }, { status: 400 });
  }

  const db = getDb();
  const [user] = await db
    .select({
      totpEnabled: users.totpEnabled,
      totpSecretEnc: users.totpSecretEnc,
      totpRecoveryHashes: users.totpRecoveryHashes,
    })
    .from(users)
    .where(eq(users.id, session.sub))
    .limit(1);

  if (!user?.totpEnabled || !user.totpSecretEnc) {
    return NextResponse.json({ error: "Two-factor authentication is not enabled." }, { status: 400 });
  }

  const secret = await decryptSecret(user.totpSecretEnc, getWebSessionSecret());
  let verified = secret ? await verifyTotpCode(secret, parsed.data.code) : false;

  if (!verified && Array.isArray(user.totpRecoveryHashes)) {
    const candidateHash = await hashRecoveryCode(parsed.data.code);
    for (const stored of user.totpRecoveryHashes) {
      if (await constantTimeEqual(candidateHash, stored)) {
        verified = true;
        break;
      }
    }
  }

  if (!verified) {
    return NextResponse.json({ error: "Invalid verification or recovery code." }, { status: 403 });
  }

  await db
    .update(users)
    .set({
      totpEnabled: false,
      totpSecretEnc: null,
      totpRecoveryHashes: [],
      updatedAt: new Date(),
    })
    .where(eq(users.id, session.sub));

  return NextResponse.json({ ok: true, enabled: false });
}
