import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import {
  constantTimeEqual,
  exchangeOAuthCodeForProfile,
  getPublicAppUrl,
  isOAuthProvider,
  isValidGitHubAvatarUrl,
  randomTokenHex,
} from "@branchink/core";
import { getDb, isDatabaseConfigured, oauthAccounts, users } from "@branchink/db";
import {
  createSignedTempCookie,
  createWebSessionCookie,
  TWO_FACTOR_PENDING_COOKIE,
} from "@/lib/session";

const OAUTH_STATE_COOKIE = process.env.NODE_ENV === "production" ? "__Host-bk_oauth_state" : "bk_oauth_state";

function getGitHubCreds() {
  return {
    clientId: process.env.GITHUB_CLIENT_ID?.trim() ?? "",
    clientSecret: process.env.GITHUB_CLIENT_SECRET?.trim() ?? "",
  };
}

function redirectWithError(baseUrl: string, code: string) {
  const res = NextResponse.redirect(new URL(`/auth?error=${encodeURIComponent(code)}`, baseUrl));
  res.cookies.set(OAUTH_STATE_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider } = await context.params;
  const baseUrl = getPublicAppUrl() || request.nextUrl.origin;

  if (!isOAuthProvider(provider) || !isDatabaseConfigured()) {
    return redirectWithError(baseUrl, "oauth_unavailable");
  }

  const creds = getGitHubCreds();
  if (!creds.clientId || !creds.clientSecret) {
    return redirectWithError(baseUrl, "oauth_unavailable");
  }

  const code = request.nextUrl.searchParams.get("code") ?? "";
  const state = request.nextUrl.searchParams.get("state") ?? "";
  const storedState = request.cookies.get(OAUTH_STATE_COOKIE)?.value ?? "";
  const expectedState = `${provider}:${state}`;

  if (!code || !state || !storedState || !(await constantTimeEqual(storedState, expectedState))) {
    return redirectWithError(baseUrl, "oauth_state_invalid");
  }

  const redirectUri = `${baseUrl}/api/auth/oauth/${provider}/callback`;
  const exchanged = await exchangeOAuthCodeForProfile({
    provider,
    clientId: creds.clientId,
    clientSecret: creds.clientSecret,
    redirectUri,
    code,
  });
  if (!exchanged.ok) {
    return redirectWithError(baseUrl, exchanged.error);
  }

  const { profile } = exchanged;
  const safeAvatarUrl =
    profile.avatarUrl && isValidGitHubAvatarUrl(profile.avatarUrl) ? profile.avatarUrl : null;
  const db = getDb();

  // 1. Existing linked OAuth account?
  const [linked] = await db
    .select({ userId: oauthAccounts.userId })
    .from(oauthAccounts)
    .where(
      and(
        eq(oauthAccounts.provider, profile.provider),
        eq(oauthAccounts.providerAccountId, profile.providerAccountId)
      )
    )
    .limit(1);

  let targetUser:
    | {
        id: string;
        email: string;
        handle: string;
        imageKey: string | null;
        role: "reader" | "author" | "moderator" | "admin";
        status: "active" | "suspended" | "banned";
        totpEnabled: boolean;
      }
    | undefined;

  if (linked) {
    [targetUser] = await db
      .select({
        id: users.id,
        email: users.email,
        handle: users.handle,
        imageKey: users.imageKey,
        role: users.role,
        status: users.status,
        totpEnabled: users.totpEnabled,
      })
      .from(users)
      .where(eq(users.id, linked.userId))
      .limit(1);

    if (targetUser && !targetUser.imageKey && safeAvatarUrl) {
      await db
        .update(users)
        .set({ imageKey: safeAvatarUrl, updatedAt: new Date() })
        .where(eq(users.id, targetUser.id));
      targetUser.imageKey = safeAvatarUrl;
    }
  } else {
    // 2. Existing user with matching verified email? Link this provider safely.
    [targetUser] = await db
      .select({
        id: users.id,
        email: users.email,
        handle: users.handle,
        imageKey: users.imageKey,
        role: users.role,
        status: users.status,
        totpEnabled: users.totpEnabled,
      })
      .from(users)
      .where(eq(users.email, profile.email))
      .limit(1);

    if (targetUser) {
      if (targetUser.status !== "active") {
        return redirectWithError(baseUrl, targetUser.status === "banned" ? "account_banned" : "account_suspended");
      }
      await db.insert(oauthAccounts).values({
        id: crypto.randomUUID(),
        userId: targetUser.id,
        provider: profile.provider,
        providerAccountId: profile.providerAccountId,
      });
      await db
        .update(users)
        .set({
          emailVerified: true,
          ...(!targetUser.imageKey && safeAvatarUrl ? { imageKey: safeAvatarUrl } : {}),
          updatedAt: new Date(),
        })
        .where(eq(users.id, targetUser.id));
      if (!targetUser.imageKey && safeAvatarUrl) {
        targetUser.imageKey = safeAvatarUrl;
      }
    } else {
      // 3. Create new account with a unique handle.
      let handle = profile.suggestedHandle;
      const [existingHandle] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.handle, handle))
        .limit(1);
      if (existingHandle) {
        handle = `${handle.slice(0, 22)}-${randomTokenHex(2)}`;
      }

      const userId = crypto.randomUUID();
      await db.insert(users).values({
        id: userId,
        name: profile.name,
        handle,
        email: profile.email,
        emailVerified: true,
        imageKey: safeAvatarUrl,
        passwordHash: null,
        role: "author",
        status: "active",
        trustTier: "new",
      });
      await db.insert(oauthAccounts).values({
        id: crypto.randomUUID(),
        userId,
        provider: profile.provider,
        providerAccountId: profile.providerAccountId,
      });

      targetUser = {
        id: userId,
        email: profile.email,
        handle,
        imageKey: safeAvatarUrl,
        role: "author",
        status: "active",
        totpEnabled: false,
      };
    }
  }

  if (!targetUser) {
    return redirectWithError(baseUrl, "oauth_failed");
  }
  if (targetUser.status === "banned") {
    return redirectWithError(baseUrl, "account_banned");
  }
  if (targetUser.status === "suspended") {
    return redirectWithError(baseUrl, "account_suspended");
  }

  if (targetUser.totpEnabled) {
    const challengeRes = NextResponse.redirect(new URL("/auth?twoFactor=1", baseUrl));
    challengeRes.cookies.set(OAUTH_STATE_COOKIE, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
    const pendingCookie = await createSignedTempCookie(
      TWO_FACTOR_PENDING_COOKIE,
      { sub: targetUser.id },
      300
    );
    challengeRes.cookies.set(pendingCookie.name, pendingCookie.value, pendingCookie.options);
    return challengeRes;
  }

  const response = NextResponse.redirect(new URL("/", baseUrl));
  response.cookies.set(OAUTH_STATE_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  const cookie = await createWebSessionCookie(
    {
      id: targetUser.id,
      email: targetUser.email,
      handle: targetUser.handle,
      role: targetUser.role,
    },
    request
  );
  response.cookies.set(cookie.name, cookie.value, cookie.options);
  return response;
}
