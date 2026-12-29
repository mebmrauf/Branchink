import { NextRequest, NextResponse } from "next/server";
import {
  adminLoginSchema,
  constantTimeEqual,
  RATE_LIMIT_POLICIES,
  sha256Hex,
  verifySameOriginRequest,
} from "@branchink/core";
import { auditLogs, getDb, isDatabaseConfigured } from "@branchink/db";
import { createAdminSessionCookie, getAdminEnvCredentials } from "@/lib/admin-auth";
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

  if (!emailMatch || !passMatch) {
    return NextResponse.json({ error: "Invalid admin credentials." }, { status: 401 });
  }

  const dbUrl = process.env.ADMIN_DATABASE_URL || process.env.DATABASE_URL;
  if (isDatabaseConfigured(dbUrl)) {
    const db = getDb(dbUrl);
    const ipHash = await sha256Hex(request.headers.get("cf-connecting-ip") ?? "unknown");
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
