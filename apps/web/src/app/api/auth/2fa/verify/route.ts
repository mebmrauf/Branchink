import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import {
  constantTimeEqual,
  decryptSecret,
  getPublicAppUrl,
  hashRecoveryCode,
  RATE_LIMIT_POLICIES,
  verifySameOriginRequest,
  verifyTotpCode,
} from "@branchink/core";
import { getDb, isDatabaseConfigured, users } from "@branchink/db";
import { enforceWebRateLimit } from "@/lib/rate-limit";
import {
  clearSignedTempCookie,
  createWebSessionCookie,
  getWebSessionSecret,
  readSignedTempCookie,
  TWO_FACTOR_PENDING_COOKIE,
} from "@/lib/session";

const verifySchema = z.object({
  code: z.string().trim().min(6).max(20),
});

export async function POST(request: NextRequest) {
  if (!verifySameOriginRequest(request, getPublicAppUrl())) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }
  const limited = await enforceWebRateLimit(request, RATE_LIMIT_POLICIES.authLogin);
  if (limited) return limited;

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Service unavailable." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = verifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter your 6-digit code or recovery code." }, { status: 400 });
  }

  const pending = await readSignedTempCookie<{ sub: string }>(
    request.cookies.get(TWO_FACTOR_PENDING_COOKIE)?.value
  );
  if (!pending?.sub) {
    return NextResponse.json({ error: "Verification session expired. Please sign in again." }, { status: 401 });
  }

  const db = getDb();
  const [user] = await db
    .select({
      id: users.id,
      email: users.email,
      handle: users.handle,
      name: users.name,
      role: users.role,
      status: users.status,
      emailVerified: users.emailVerified,
      totpEnabled: users.totpEnabled,
      totpSecretEnc: users.totpSecretEnc,
      totpRecoveryHashes: users.totpRecoveryHashes,
    })
    .from(users)
    .where(eq(users.id, pending.sub))
    .limit(1);

  if (!user || user.status !== "active" || !user.totpEnabled || !user.totpSecretEnc) {
    return NextResponse.json({ error: "Unable to complete sign-in." }, { status: 401 });
  }

  const secret = await decryptSecret(user.totpSecretEnc, getWebSessionSecret());
  let verified = secret ? await verifyTotpCode(secret, parsed.data.code) : false;
  let usedRecoveryIndex = -1;

  if (!verified && Array.isArray(user.totpRecoveryHashes)) {
    const candidateHash = await hashRecoveryCode(parsed.data.code);
    for (let i = 0; i < user.totpRecoveryHashes.length; i++) {
      const stored = user.totpRecoveryHashes[i];
      if (stored && (await constantTimeEqual(candidateHash, stored))) {
        verified = true;
        usedRecoveryIndex = i;
        break;
      }
    }
  }

  if (!verified) {
    return NextResponse.json({ error: "Invalid verification or recovery code." }, { status: 401 });
  }

  if (usedRecoveryIndex >= 0) {
    const remaining = user.totpRecoveryHashes.filter((_, idx) => idx !== usedRecoveryIndex);
    await db
      .update(users)
      .set({ totpRecoveryHashes: remaining, updatedAt: new Date() })
      .where(eq(users.id, user.id));
  }

  const response = NextResponse.json({
    ok: true,
    usedRecoveryCode: usedRecoveryIndex >= 0,
    user: {
      id: user.id,
      handle: user.handle,
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
      role: user.role,
    },
  });
  const cleared = clearSignedTempCookie(TWO_FACTOR_PENDING_COOKIE);
  response.cookies.set(cleared.name, cleared.value, cleared.options);
  const cookie = await createWebSessionCookie(
    { id: user.id, email: user.email, handle: user.handle, role: user.role },
    request
  );
  response.cookies.set(cookie.name, cookie.value, cookie.options);
  return response;
}
