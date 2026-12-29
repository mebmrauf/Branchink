import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import {
  adminLoginSchema,
  constantTimeEqual,
  RATE_LIMIT_POLICIES,
  sha256Hex,
  verifySameOriginRequest,
} from "@branchink/core";
import { adminSecurity, auditLogs, getDb, isDatabaseConfigured } from "@branchink/db";
import {
  ADMIN_2FA_PENDING_COOKIE,
  createAdminSessionCookie,
  createAdminTempCookie,
  getAdminEnvCredentials,
} from "@/lib/admin-auth";
import { enforceAdminRateLimit } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  if (!verifySameOriginRequest(request, process.env.NEXT_PUBLIC_ADMIN_URL)) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }
  const limited = await enforceAdminRateLimit(request, RATE_LIMIT_POLICIES.authAdminLogin);
  if (limited) return limited;
  const envCreds = getAdminEnvCredentials();
  if (!envCreds) {
    return NextResponse.json(
      { error: "Admin sign-in is temporarily unavailable." },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = adminLoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 });
  }

  const [emailMatch, passMatch] = await Promise.all([
    constantTimeEqual(parsed.data.email, envCreds.email),
    constantTimeEqual(parsed.data.password, envCreds.password),
  ]);

  const dbUrl = process.env.ADMIN_DATABASE_URL || process.env.DATABASE_URL;
  const ipHash = await sha256Hex(request.headers.get("cf-connecting-ip") ?? "unknown");

  if (!emailMatch || !passMatch) {
    if (isDatabaseConfigured(dbUrl)) {
      try {
        const db = getDb(dbUrl);
        await db.insert(auditLogs).values({
          id: crypto.randomUUID(),
          actorId: "unauthenticated",
          actorEmail: parsed.data.email.slice(0, 120),
          surface: "admin",
          action: "admin.login_failed",
          targetType: "session",
          targetId: "admin-portal",
          reason: "Invalid admin sign-in attempt",
          ipHash: ipHash.slice(0, 16),
        });
      } catch {
        // Never block auth response if audit log insert fails.
      }
    }
    return NextResponse.json({ error: "Invalid admin credentials." }, { status: 401 });
  }

  if (isDatabaseConfigured(dbUrl)) {
    const db = getDb(dbUrl);
    const [sec] = await db
      .select({ totpEnabled: adminSecurity.totpEnabled })
      .from(adminSecurity)
      .where(eq(adminSecurity.email, envCreds.email))
      .limit(1);

    if (sec?.totpEnabled) {
      const challenge = await createAdminTempCookie(
        ADMIN_2FA_PENDING_COOKIE,
        { email: envCreds.email },
        300
      );
      const res = NextResponse.json({ ok: true, requiresTwoFactor: true });
      res.cookies.set(challenge.name, challenge.value, challenge.options);
      return res;
    }

    await db.insert(auditLogs).values({
      id: crypto.randomUUID(),
      actorId: "env-admin",
      actorEmail: envCreds.email,
      surface: "admin",
      action: "admin.login",
      targetType: "session",
      targetId: "admin-portal",
      reason: "Successful admin sign-in",
      ipHash: ipHash.slice(0, 16),
    });
  }

  const response = NextResponse.json({ ok: true });
  const cookie = await createAdminSessionCookie(envCreds.email);
  response.cookies.set(cookie.name, cookie.value, cookie.options);
  return response;
}
