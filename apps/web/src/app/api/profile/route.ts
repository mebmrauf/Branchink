import { NextRequest, NextResponse } from "next/server";
import { and, eq, isNull, ne } from "drizzle-orm";
import {
  buildEmailChangeEmail,
  CLOUDINARY_DEFAULT_FOLDER,
  deleteAccountSchema,
  destroyCloudinaryImage,
  extractCloudinaryPublicId,
  getPublicAppUrl,
  isValidCloudinaryImageUrl,
  isValidGitHubAvatarUrl,
  randomTokenHex,
  RATE_LIMIT_POLICIES,
  sha256Hex,
  updateProfileSchema,
  verifyPassword,
  verifySameOriginRequest,
} from "@branchink/core";
import {
  comments,
  emailVerificationTokens,
  enqueueAndAttemptEmail,
  getDb,
  isDatabaseConfigured,
  oauthAccounts,
  passwordResetTokens,
  patches,
  postCoauthors,
  postRevisions,
  posts,
  reactions,
  reports,
  users,
} from "@branchink/db";
import { enforceWebRateLimit } from "@/lib/rate-limit";
import { clearWebSessionCookie, createWebSessionCookie, getCurrentWebSession } from "@/lib/session";

const VERIFICATION_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours

function isUniqueViolation(err: unknown): "handle" | "email" | null {
  const pgErr = err as {
    code?: string;
    constraint?: string;
    cause?: { code?: string; constraint?: string; message?: string };
  };
  const code = pgErr?.code ?? pgErr?.cause?.code;
  const detail = `${err instanceof Error ? err.message : ""} ${pgErr?.constraint ?? ""} ${pgErr?.cause?.constraint ?? ""} ${pgErr?.cause?.message ?? ""}`;
  if (code === "23505" || detail.includes("users_email_uidx") || detail.includes("users_handle_uidx")) {
    return detail.includes("users_handle_uidx") ? "handle" : "email";
  }
  return null;
}

export async function PATCH(request: NextRequest) {
  if (!verifySameOriginRequest(request, getPublicAppUrl())) {
    return NextResponse.json({ error: "Forbidden request origin." }, { status: 403 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Profile updates are temporarily unavailable." }, { status: 503 });
  }

  const session = await getCurrentWebSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }
  const limited = await enforceWebRateLimit(request, RATE_LIMIT_POLICIES.profileUpdate, session.sub);
  if (limited) return limited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = updateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid profile details." },
      { status: 400 }
    );
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
  const folder = CLOUDINARY_DEFAULT_FOLDER;

  const db = getDb();
  const [existingUser] = await db
    .select({
      imageKey: users.imageKey,
      handle: users.handle,
      email: users.email,
      role: users.role,
    })
    .from(users)
    .where(eq(users.id, session.sub))
    .limit(1);

  if (!existingUser) {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }

  let nextImageKey: string | null = null;
  if (parsed.data.imageKey) {
    const isExistingGitHubAvatar =
      parsed.data.imageKey === existingUser.imageKey &&
      isValidGitHubAvatarUrl(parsed.data.imageKey);
    if (!isExistingGitHubAvatar && !isValidCloudinaryImageUrl(parsed.data.imageKey, cloudName)) {
      return NextResponse.json(
        { error: "Please upload a valid image." },
        { status: 400 }
      );
    }
    nextImageKey = parsed.data.imageKey;
  }

  const nextHandle = parsed.data.handle ?? existingUser.handle;
  if (nextHandle !== existingUser.handle) {
    const [takenHandle] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.handle, nextHandle), ne(users.id, session.sub)))
      .limit(1);
    if (takenHandle) {
      return NextResponse.json({ error: "That handle is already taken." }, { status: 409 });
    }
  }

  const requestedEmail = parsed.data.email;
  const emailChangeRequested = Boolean(requestedEmail && requestedEmail !== existingUser.email);
  if (emailChangeRequested && requestedEmail) {
    const [takenEmail] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.email, requestedEmail), ne(users.id, session.sub)))
      .limit(1);
    if (takenEmail) {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }
  }

  const previousImageKey = existingUser.imageKey ?? null;

  // Update the database FIRST so we never delete an active image if the save fails.
  try {
    await db
      .update(users)
      .set({
        name: parsed.data.name,
        handle: nextHandle,
        bio: parsed.data.bio,
        ...(parsed.data.imageKey !== undefined ? { imageKey: nextImageKey } : {}),
        ...(emailChangeRequested && requestedEmail ? { pendingEmail: requestedEmail } : {}),
        updatedAt: new Date(),
      })
      .where(eq(users.id, session.sub));
  } catch (err) {
    const conflict = isUniqueViolation(err);
    if (conflict === "handle") {
      return NextResponse.json({ error: "That handle is already taken." }, { status: 409 });
    }
    if (conflict === "email") {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }
    throw err;
  }

  let verificationSent = false;
  if (emailChangeRequested && requestedEmail) {
    await db
      .update(emailVerificationTokens)
      .set({ usedAt: new Date() })
      .where(and(eq(emailVerificationTokens.userId, session.sub), isNull(emailVerificationTokens.usedAt)));

    const rawToken = randomTokenHex(32);
    const tokenHash = await sha256Hex(rawToken);
    await db.insert(emailVerificationTokens).values({
      id: crypto.randomUUID(),
      userId: session.sub,
      newEmail: requestedEmail,
      tokenHash,
      expiresAt: new Date(Date.now() + VERIFICATION_TTL_MS),
    });

    const appUrl = getPublicAppUrl();
    const verifyUrl = `${appUrl}/verify-email?token=${encodeURIComponent(rawToken)}`;
    const emailResult = await enqueueAndAttemptEmail({
      kind: "change_email",
      message: buildEmailChangeEmail({
        to: requestedEmail,
        name: parsed.data.name,
        verifyUrl,
      }),
      transport: {
        apiKey: process.env.RESEND_API_KEY ?? "",
        from: process.env.RESEND_FROM_EMAIL ?? "",
      },
    });
    verificationSent = emailResult.ok;
  }

  let deletedPreviousImage = false;
  if (
    parsed.data.imageKey !== undefined &&
    previousImageKey &&
    previousImageKey !== nextImageKey &&
    cloudName &&
    apiKey &&
    apiSecret
  ) {
    const publicId = extractCloudinaryPublicId(previousImageKey, cloudName, folder);
    if (publicId) {
      const destroyResult = await destroyCloudinaryImage(
        { cloudName, apiKey, apiSecret, folder },
        publicId
      );
      deletedPreviousImage = destroyResult.ok;
      if (!destroyResult.ok) {
        console.error(
          JSON.stringify({
            message: "cloudinary cleanup failed",
            publicId,
            error: destroyResult.error,
          })
        );
      }
    }
  }

  const response = NextResponse.json({
    ok: true,
    handle: nextHandle,
    emailChangeRequested,
    verificationSent,
    deletedPreviousImage,
  });

  if (nextHandle !== existingUser.handle) {
    const refreshed = await createWebSessionCookie(
      {
        id: session.sub,
        email: existingUser.email,
        handle: nextHandle,
        role: existingUser.role,
      },
      request
    );
    response.cookies.set(refreshed.name, refreshed.value, refreshed.options);
  }

  return response;
}

export async function DELETE(request: NextRequest) {
  if (!verifySameOriginRequest(request, getPublicAppUrl())) {
    return NextResponse.json({ error: "Forbidden request origin." }, { status: 403 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Account deletion is temporarily unavailable." }, { status: 503 });
  }

  const session = await getCurrentWebSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }
  const limited = await enforceWebRateLimit(request, RATE_LIMIT_POLICIES.profileDelete, session.sub);
  if (limited) return limited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = deleteAccountSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Confirm deletion details." },
      { status: 400 }
    );
  }

  const db = getDb();
  const [user] = await db
    .select({ id: users.id, passwordHash: users.passwordHash, imageKey: users.imageKey })
    .from(users)
    .where(eq(users.id, session.sub))
    .limit(1);

  if (!user) {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }

  if (user.passwordHash) {
    if (!parsed.data.password) {
      return NextResponse.json({ error: "Enter your current password to confirm." }, { status: 400 });
    }
    const validPassword = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!validPassword) {
      return NextResponse.json({ error: "Current password is incorrect." }, { status: 401 });
    }
  }

  // Atomically erase all related user data in a single Neon HTTP batch transaction.
  await db.batch([
    db.delete(posts).where(eq(posts.authorId, user.id)),
    db.delete(postRevisions).where(eq(postRevisions.authorId, user.id)),
    db.delete(patches).where(eq(patches.authorId, user.id)),
    db.delete(postCoauthors).where(eq(postCoauthors.userId, user.id)),
    db.delete(comments).where(eq(comments.authorId, user.id)),
    db.delete(reactions).where(eq(reactions.userId, user.id)),
    db.delete(reports).where(eq(reports.reporterId, user.id)),
    db.delete(emailVerificationTokens).where(eq(emailVerificationTokens.userId, user.id)),
    db.delete(passwordResetTokens).where(eq(passwordResetTokens.userId, user.id)),
    db.delete(oauthAccounts).where(eq(oauthAccounts.userId, user.id)),
    db.delete(users).where(eq(users.id, user.id)),
  ]);

  // Destroy Cloudinary avatar only after DB erasure succeeds.
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
  if (user.imageKey && cloudName && apiKey && apiSecret) {
    const publicId = extractCloudinaryPublicId(user.imageKey, cloudName, CLOUDINARY_DEFAULT_FOLDER);
    if (publicId) {
      await destroyCloudinaryImage({ cloudName, apiKey, apiSecret, folder: CLOUDINARY_DEFAULT_FOLDER }, publicId);
    }
  }

  const response = NextResponse.json({ ok: true, message: "Your account and all associated data have been deleted." });
  const cleared = clearWebSessionCookie();
  response.cookies.set(cleared.name, cleared.value, cleared.options);
  return response;
}
