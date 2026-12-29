import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import {
  checkRateLimit,
  getPublicAppUrl,
  hashPassword,
  setOrChangePasswordSchema,
  sha256Hex,
  verifyPassword,
  verifySameOriginRequest,
} from "@branchink/core";
import { auditLogs, getDb, isDatabaseConfigured, users } from "@branchink/db";
import { createWebSessionCookie, getCurrentWebSession } from "@/lib/session";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(request: NextRequest) {
  if (!verifySameOriginRequest(request, getPublicAppUrl())) {
    return NextResponse.json({ error: "Forbidden request origin." }, { status: 403, headers: NO_STORE });
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Password updates are temporarily unavailable." },
      { status: 503, headers: NO_STORE }
    );
  }

  const session = await getCurrentWebSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401, headers: NO_STORE });
  }

  const ip =
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "local";
  const rate = checkRateLimit({
    key: `password:${session.sub}:${ip}`,
    limit: 8,
    windowMs: 60_000 * 15,
  });
  if (!rate.ok) {
    return NextResponse.json(
      { error: "Too many attempts. Please wait a few minutes and try again." },
      { status: 429, headers: NO_STORE }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400, headers: NO_STORE });
  }

  const parsed = setOrChangePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid password details." },
      { status: 400, headers: NO_STORE }
    );
  }

  const db = getDb();
  const [user] = await db
    .select({
      id: users.id,
      email: users.email,
      handle: users.handle,
      role: users.role,
      passwordHash: users.passwordHash,
    })
    .from(users)
    .where(eq(users.id, session.sub))
    .limit(1);

  if (!user) {
    return NextResponse.json({ error: "Account not found." }, { status: 404, headers: NO_STORE });
  }

  const hadPassword = Boolean(user.passwordHash);
  if (hadPassword && user.passwordHash) {
    if (!parsed.data.currentPassword) {
      return NextResponse.json(
        { error: "Enter your current password." },
        { status: 400, headers: NO_STORE }
      );
    }
    const valid = await verifyPassword(parsed.data.currentPassword, user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 401, headers: NO_STORE }
      );
    }
  }

  const newHash = await hashPassword(parsed.data.newPassword);
  await db
    .update(users)
    .set({ passwordHash: newHash, updatedAt: new Date() })
    .where(eq(users.id, user.id));

  const ipHash = await sha256Hex(ip);
  await db.insert(auditLogs).values({
    id: crypto.randomUUID(),
    actorId: user.id,
    actorEmail: user.email,
    surface: "web",
    action: hadPassword ? "security.password_changed" : "security.password_set",
    targetType: "user",
    targetId: user.id,
    reason: hadPassword ? "User changed password from profile" : "OAuth user set password from profile",
    ipHash: ipHash.slice(0, 16),
  });

  const response = NextResponse.json(
    {
      ok: true,
      hasPassword: true,
      message: hadPassword
        ? "Password updated."
        : "Password set. You can now sign in with either GitHub or email and password.",
    },
    { headers: NO_STORE }
  );
  const refreshed = await createWebSessionCookie({
    id: user.id,
    email: user.email,
    handle: user.handle,
    role: user.role,
  });
  response.cookies.set(refreshed.name, refreshed.value, refreshed.options);
  return response;
}
