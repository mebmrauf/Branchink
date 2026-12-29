import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import {
  getPublicAppUrl,
  hashPassword,
  loginSchema,
  randomTokenHex,
  registerSchema,
  sendVerificationEmail,
  sha256Hex,
  verifyPassword,
  verifyTurnstileToken,
} from "@branchink/core";
import { emailVerificationTokens, getDb, isDatabaseConfigured, users } from "@branchink/db";
import { clearWebSessionCookie, createWebSessionCookie, getCurrentWebSession } from "@/lib/session";

const VERIFICATION_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours

function dbMissingResponse() {
  return NextResponse.json(
    { error: "Service is temporarily unavailable. Please try again later." },
    { status: 503 }
  );
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ action: string }> }
) {
  const { action } = await context.params;

  if (action === "me") {
    const session = await getCurrentWebSession();
    return NextResponse.json({ user: session });
  }

  if (action === "verify") {
    if (!isDatabaseConfigured()) return dbMissingResponse();
    const token = request.nextUrl.searchParams.get("token") ?? "";
    if (!token || token.length < 16) {
      return NextResponse.json({ error: "Invalid verification link." }, { status: 400 });
    }
    const tokenHash = await sha256Hex(token);
    const db = getDb();
    const [record] = await db
      .select()
      .from(emailVerificationTokens)
      .where(eq(emailVerificationTokens.tokenHash, tokenHash))
      .limit(1);

    if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
      return NextResponse.json({ error: "Verification link is invalid or expired." }, { status: 400 });
    }

    await db.update(users).set({ emailVerified: true, updatedAt: new Date() }).where(eq(users.id, record.userId));
    await db
      .update(emailVerificationTokens)
      .set({ usedAt: new Date() })
      .where(eq(emailVerificationTokens.id, record.id));

    return NextResponse.json({ ok: true, message: "Email verified! You can now sign in and publish." });
  }

  return NextResponse.json({ error: "Not found" }, { status: 404 });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ action: string }> }
) {
  const { action } = await context.params;

  if (action === "logout") {
    const response = NextResponse.json({ ok: true });
    const cleared = clearWebSessionCookie();
    response.cookies.set(cleared.name, cleared.value, cleared.options);
    return response;
  }

  if (!isDatabaseConfigured()) return dbMissingResponse();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const db = getDb();

  if (action === "register") {
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid registration details." },
        { status: 400 }
      );
    }

    const turnstile = await verifyTurnstileToken({
      token: parsed.data.turnstileToken,
      secretKey: process.env.TURNSTILE_SECRET_KEY,
      expectedAction: "signup",
      expectedHostnamesCsv: process.env.TURNSTILE_HOSTNAMES,
      remoteIp: request.headers.get("cf-connecting-ip") ?? undefined,
    });
    if (!turnstile.ok) {
      return NextResponse.json({ error: "Bot verification failed." }, { status: 403 });
    }

    const [existingEmail] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, parsed.data.email))
      .limit(1);
    if (existingEmail) {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }

    const [existingHandle] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.handle, parsed.data.handle))
      .limit(1);
    if (existingHandle) {
      return NextResponse.json({ error: "That handle is already taken." }, { status: 409 });
    }

    const userId = crypto.randomUUID();
    const passwordHash = await hashPassword(parsed.data.password);
    try {
      await db.insert(users).values({
        id: userId,
        name: parsed.data.name,
        handle: parsed.data.handle,
        email: parsed.data.email,
        passwordHash,
        emailVerified: false,
        role: "author",
        status: "active",
        trustTier: "new",
      });
    } catch (err) {
      const pgErr = err as { code?: string; constraint?: string; cause?: { code?: string; constraint?: string; message?: string } };
      const code = pgErr?.code ?? pgErr?.cause?.code;
      const detail = `${err instanceof Error ? err.message : ""} ${pgErr?.constraint ?? ""} ${pgErr?.cause?.constraint ?? ""} ${pgErr?.cause?.message ?? ""}`;
      if (code === "23505" || detail.includes("users_email_uidx") || detail.includes("users_handle_uidx")) {
        const isHandle = detail.includes("users_handle_uidx");
        return NextResponse.json(
          { error: isHandle ? "That handle is already taken." : "An account with this email already exists." },
          { status: 409 }
        );
      }
      throw err;
    }

    const rawToken = randomTokenHex(32);
    const tokenHash = await sha256Hex(rawToken);
    await db.insert(emailVerificationTokens).values({
      id: crypto.randomUUID(),
      userId,
      tokenHash,
      expiresAt: new Date(Date.now() + VERIFICATION_TTL_MS),
    });

    const appUrl = getPublicAppUrl();
    const verifyUrl = `${appUrl}/verify-email?token=${encodeURIComponent(rawToken)}`;
    const emailResult = await sendVerificationEmail({
      apiKey: process.env.RESEND_API_KEY ?? "",
      from: process.env.RESEND_FROM_EMAIL ?? "",
      to: parsed.data.email,
      name: parsed.data.name,
      verifyUrl,
    });

    const response = NextResponse.json(
      {
        ok: true,
        emailSent: emailResult.ok,
        message: emailResult.ok
          ? "Account created! Check your inbox to verify your email."
          : "Account created. Verification email could not be sent right now.",
      },
      { status: 201 }
    );
    const cookie = await createWebSessionCookie({
      id: userId,
      email: parsed.data.email,
      handle: parsed.data.handle,
      role: "author",
    });
    response.cookies.set(cookie.name, cookie.value, cookie.options);
    return response;
  }

  if (action === "login") {
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid login details." },
        { status: 400 }
      );
    }

    const turnstile = await verifyTurnstileToken({
      token: parsed.data.turnstileToken,
      secretKey: process.env.TURNSTILE_SECRET_KEY,
      expectedAction: "login",
      expectedHostnamesCsv: process.env.TURNSTILE_HOSTNAMES,
      remoteIp: request.headers.get("cf-connecting-ip") ?? undefined,
    });
    if (!turnstile.ok) {
      return NextResponse.json({ error: "Bot verification failed." }, { status: 403 });
    }

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, parsed.data.email))
      .limit(1);

    // Generic error message prevents user enumeration.
    if (!user || !user.passwordHash || user.status !== "active") {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const valid = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const response = NextResponse.json({
      ok: true,
      user: {
        id: user.id,
        handle: user.handle,
        name: user.name,
        email: user.email,
        emailVerified: user.emailVerified,
        role: user.role,
      },
    });
    const cookie = await createWebSessionCookie({
      id: user.id,
      email: user.email,
      handle: user.handle,
      role: user.role,
    });
    response.cookies.set(cookie.name, cookie.value, cookie.options);
    return response;
  }

  return NextResponse.json({ error: "Not found" }, { status: 404 });
}
