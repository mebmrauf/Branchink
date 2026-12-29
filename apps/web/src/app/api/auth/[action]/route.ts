import { NextRequest, NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import {
  buildPasswordResetEmail,
  buildVerificationEmail,
  forgotPasswordSchema,
  getPublicAppUrl,
  hashPassword,
  loginSchema,
  randomTokenHex,
  RATE_LIMIT_POLICIES,
  registerSchema,
  resetPasswordSchema,
  sha256Hex,
  verifyBotTrap,
  verifyPassword,
  verifyTurnstileToken,
} from "@branchink/core";
import { emailVerificationTokens, enqueueAndAttemptEmail, getDb, isDatabaseConfigured, passwordResetTokens, users } from "@branchink/db";
import { enforceWebRateLimit } from "@/lib/rate-limit";
import {
  clearWebSessionCookie,
  createSignedTempCookie,
  createWebSessionCookie,
  getCurrentWebSession,
  revokeWebSession,
  TWO_FACTOR_PENDING_COOKIE,
  WEB_SESSION_COOKIE,
} from "@/lib/session";
import { verifySessionToken } from "@branchink/core";
import { getWebSessionSecret } from "@/lib/session";

const VERIFICATION_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours
const RESET_TTL_MS = 1000 * 60 * 60; // 1 hour

function dbMissingResponse() {
  return NextResponse.json(
    { error: "Service is temporarily unavailable. Please try again later." },
    { status: 503 }
  );
}

function isUniqueViolation(err: unknown): { isUnique: boolean; field: "handle" | "email" | "unknown" } {
  const pgErr = err as {
    code?: string;
    constraint?: string;
    cause?: { code?: string; constraint?: string; message?: string };
  };
  const code = pgErr?.code ?? pgErr?.cause?.code;
  const detail = `${err instanceof Error ? err.message : ""} ${pgErr?.constraint ?? ""} ${pgErr?.cause?.constraint ?? ""} ${pgErr?.cause?.message ?? ""}`;
  if (code === "23505" || detail.includes("users_email_uidx") || detail.includes("users_handle_uidx")) {
    if (detail.includes("users_handle_uidx")) return { isUnique: true, field: "handle" };
    if (detail.includes("users_email_uidx")) return { isUnique: true, field: "email" };
    return { isUnique: true, field: "unknown" };
  }
  return { isUnique: false, field: "unknown" };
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

    if (record.newEmail) {
      const [taken] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, record.newEmail))
        .limit(1);
      if (taken && taken.id !== record.userId) {
        return NextResponse.json({ error: "That email address is already in use by another account." }, { status: 409 });
      }

      try {
        await db
          .update(users)
          .set({
            email: record.newEmail,
            pendingEmail: null,
            emailVerified: true,
            updatedAt: new Date(),
          })
          .where(eq(users.id, record.userId));
      } catch (err) {
        if (isUniqueViolation(err).isUnique) {
          return NextResponse.json({ error: "That email address is already in use." }, { status: 409 });
        }
        throw err;
      }

      await db
        .update(emailVerificationTokens)
        .set({ usedAt: new Date() })
        .where(eq(emailVerificationTokens.id, record.id));

      return NextResponse.json({ ok: true, message: "Your new email address is verified and active." });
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
    const token = request.cookies.get(WEB_SESSION_COOKIE)?.value;
    const payload = await verifySessionToken(token, getWebSessionSecret());
    if (payload?.sid) {
      await revokeWebSession(payload.sid, payload.sub).catch(() => {});
    }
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
    const limited = await enforceWebRateLimit(request, RATE_LIMIT_POLICIES.authRegister);
    if (limited) return limited;

    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid registration details." },
        { status: 400 }
      );
    }

    const trap = verifyBotTrap({ honeypot: parsed.data.website, formLoadedAt: parsed.data.formLoadedAt });
    if (!trap.ok) {
      return NextResponse.json({ error: "Verification check failed. Please try again." }, { status: 403 });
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
      const uniq = isUniqueViolation(err);
      if (uniq.isUnique) {
        return NextResponse.json(
          { error: uniq.field === "handle" ? "That handle is already taken." : "An account with this email already exists." },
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
    const emailResult = await enqueueAndAttemptEmail({
      kind: "verify_email",
      message: buildVerificationEmail({
        to: parsed.data.email,
        name: parsed.data.name,
        verifyUrl,
      }),
      transport: {
        apiKey: process.env.RESEND_API_KEY ?? "",
        from: process.env.RESEND_FROM_EMAIL ?? "",
      },
    });

    const response = NextResponse.json(
      {
        ok: true,
        emailSent: emailResult.ok,
        emailQueued: emailResult.queued,
        message: emailResult.ok
          ? "Account created! Check your inbox to verify your email."
          : "Account created! Verification email is queued and will retry automatically.",
      },
      { status: 201 }
    );
    const cookie = await createWebSessionCookie(
      {
        id: userId,
        email: parsed.data.email,
        handle: parsed.data.handle,
        role: "author",
      },
      request
    );
    response.cookies.set(cookie.name, cookie.value, cookie.options);
    return response;
  }

  if (action === "login") {
    const limited = await enforceWebRateLimit(request, RATE_LIMIT_POLICIES.authLogin);
    if (limited) return limited;

    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid login details." },
        { status: 400 }
      );
    }

    const trap = verifyBotTrap({ honeypot: parsed.data.website, formLoadedAt: parsed.data.formLoadedAt });
    if (!trap.ok) {
      return NextResponse.json({ error: "Verification check failed. Please try again." }, { status: 403 });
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

    // Generic error message prevents user enumeration prior to password verification.
    if (!user || !user.passwordHash) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const valid = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    if (user.status === "banned") {
      return NextResponse.json({ error: "Your account has been banned from BranchInk." }, { status: 403 });
    }
    if (user.status === "suspended") {
      return NextResponse.json({ error: "Your account is currently suspended." }, { status: 403 });
    }

    if (user.totpEnabled) {
      const challengeCookie = await createSignedTempCookie(
        TWO_FACTOR_PENDING_COOKIE,
        { sub: user.id },
        300
      );
      const challengeRes = NextResponse.json({ ok: true, requiresTwoFactor: true });
      challengeRes.cookies.set(challengeCookie.name, challengeCookie.value, challengeCookie.options);
      return challengeRes;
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
    const cookie = await createWebSessionCookie(
      {
        id: user.id,
        email: user.email,
        handle: user.handle,
        role: user.role,
      },
      request
    );
    response.cookies.set(cookie.name, cookie.value, cookie.options);
    return response;
  }

  if (action === "forgot-password") {
    const limited = await enforceWebRateLimit(request, RATE_LIMIT_POLICIES.authForgotPassword);
    if (limited) return limited;

    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Enter a valid email address." },
        { status: 400 }
      );
    }

    const trap = verifyBotTrap({ honeypot: parsed.data.website, formLoadedAt: parsed.data.formLoadedAt });
    if (!trap.ok) {
      return NextResponse.json({ error: "Verification check failed. Please try again." }, { status: 403 });
    }

    const turnstile = await verifyTurnstileToken({
      token: parsed.data.turnstileToken,
      secretKey: process.env.TURNSTILE_SECRET_KEY,
      expectedAction: "forgot_password",
      expectedHostnamesCsv: process.env.TURNSTILE_HOSTNAMES,
      remoteIp: request.headers.get("cf-connecting-ip") ?? undefined,
    });
    if (!turnstile.ok) {
      return NextResponse.json({ error: "Bot verification failed." }, { status: 403 });
    }

    const [user] = await db
      .select({ id: users.id, name: users.name, email: users.email, status: users.status })
      .from(users)
      .where(eq(users.email, parsed.data.email))
      .limit(1);

    if (user && user.status === "active") {
      await db
        .update(passwordResetTokens)
        .set({ usedAt: new Date() })
        .where(and(eq(passwordResetTokens.userId, user.id), isNull(passwordResetTokens.usedAt)));

      const rawToken = randomTokenHex(32);
      const tokenHash = await sha256Hex(rawToken);
      await db.insert(passwordResetTokens).values({
        id: crypto.randomUUID(),
        userId: user.id,
        tokenHash,
        expiresAt: new Date(Date.now() + RESET_TTL_MS),
      });

      const appUrl = getPublicAppUrl();
      const resetUrl = `${appUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;
      await enqueueAndAttemptEmail({
        kind: "reset_password",
        message: buildPasswordResetEmail({
          to: user.email,
          name: user.name,
          resetUrl,
        }),
        transport: {
          apiKey: process.env.RESEND_API_KEY ?? "",
          from: process.env.RESEND_FROM_EMAIL ?? "",
        },
      });
    }

    // Always return identical message to prevent email enumeration.
    return NextResponse.json({
      ok: true,
      message: "If an account exists for that email, a password reset link has been sent.",
    });
  }

  if (action === "resend-verification") {
    const session = await getCurrentWebSession();
    if (!session) {
      return NextResponse.json({ error: "Sign in required." }, { status: 401 });
    }
    const limited = await enforceWebRateLimit(request, RATE_LIMIT_POLICIES.authResendVerify, session.sub);
    if (limited) return limited;

    const [user] = await db
      .select({ id: users.id, name: users.name, email: users.email, emailVerified: users.emailVerified })
      .from(users)
      .where(eq(users.id, session.sub))
      .limit(1);

    if (!user) return NextResponse.json({ error: "Account not found." }, { status: 404 });
    if (user.emailVerified) {
      return NextResponse.json({ ok: true, message: "Your email is already verified." });
    }

    await db
      .update(emailVerificationTokens)
      .set({ usedAt: new Date() })
      .where(and(eq(emailVerificationTokens.userId, user.id), isNull(emailVerificationTokens.usedAt)));

    const rawToken = randomTokenHex(32);
    const tokenHash = await sha256Hex(rawToken);
    await db.insert(emailVerificationTokens).values({
      id: crypto.randomUUID(),
      userId: user.id,
      tokenHash,
      expiresAt: new Date(Date.now() + VERIFICATION_TTL_MS),
    });

    const appUrl = getPublicAppUrl();
    const verifyUrl = `${appUrl}/verify-email?token=${encodeURIComponent(rawToken)}`;
    const sent = await enqueueAndAttemptEmail({
      kind: "verify_email",
      message: buildVerificationEmail({
        to: user.email,
        name: user.name,
        verifyUrl,
      }),
      transport: {
        apiKey: process.env.RESEND_API_KEY ?? "",
        from: process.env.RESEND_FROM_EMAIL ?? "",
      },
    });

    return NextResponse.json({
      ok: true,
      message: sent.ok
        ? "Verification email sent! Check your inbox."
        : "Verification email is queued and will retry automatically.",
    });
  }

  if (action === "reset-password") {
    const limited = await enforceWebRateLimit(request, RATE_LIMIT_POLICIES.authResetPassword);
    if (limited) return limited;

    const parsed = resetPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid reset details." },
        { status: 400 }
      );
    }

    const trap = verifyBotTrap({ honeypot: parsed.data.website, formLoadedAt: parsed.data.formLoadedAt });
    if (!trap.ok) {
      return NextResponse.json({ error: "Verification check failed. Please try again." }, { status: 403 });
    }

    const turnstile = await verifyTurnstileToken({
      token: parsed.data.turnstileToken,
      secretKey: process.env.TURNSTILE_SECRET_KEY,
      expectedAction: "reset_password",
      expectedHostnamesCsv: process.env.TURNSTILE_HOSTNAMES,
      remoteIp: request.headers.get("cf-connecting-ip") ?? undefined,
    });
    if (!turnstile.ok) {
      return NextResponse.json({ error: "Bot verification failed." }, { status: 403 });
    }

    const tokenHash = await sha256Hex(parsed.data.token);
    const [record] = await db
      .select()
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.tokenHash, tokenHash))
      .limit(1);

    if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
      return NextResponse.json({ error: "This reset link is invalid or has expired." }, { status: 400 });
    }

    const [user] = await db
      .select({ id: users.id, status: users.status })
      .from(users)
      .where(eq(users.id, record.userId))
      .limit(1);
    if (!user || user.status !== "active") {
      return NextResponse.json({ error: "Unable to reset password for this account." }, { status: 403 });
    }

    const passwordHash = await hashPassword(parsed.data.password);
    await db
      .update(users)
      .set({ passwordHash, updatedAt: new Date() })
      .where(eq(users.id, user.id));
    await db
      .update(passwordResetTokens)
      .set({ usedAt: new Date() })
      .where(and(eq(passwordResetTokens.userId, user.id), isNull(passwordResetTokens.usedAt)));

    return NextResponse.json({
      ok: true,
      message: "Your password has been updated. You can now sign in.",
    });
  }

  return NextResponse.json({ error: "Not found" }, { status: 404 });
}
