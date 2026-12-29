import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { signSessionToken, verifySessionToken, type SessionPayload } from "@branchink/core";
import { getDb, isDatabaseConfigured, users } from "@branchink/db";

export const WEB_SESSION_COOKIE = process.env.NODE_ENV === "production" ? "__Host-bk_session" : "bk_session";

const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length >= 16) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET must be set (min 16 chars) in production.");
  }
  return "dev-only-insecure-web-session-secret-change-in-env";
}

export async function createWebSessionCookie(user: {
  id: string;
  email: string;
  handle: string;
  role: SessionPayload["role"];
}): Promise<{ name: string; value: string; options: Record<string, unknown> }> {
  const token = await signSessionToken(
    {
      sub: user.id,
      email: user.email,
      handle: user.handle,
      role: user.role,
      exp: Date.now() + SESSION_TTL_MS,
    },
    getSessionSecret()
  );

  return {
    name: WEB_SESSION_COOKIE,
    value: token,
    options: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax" as const,
      path: "/",
      maxAge: Math.floor(SESSION_TTL_MS / 1000),
    },
  };
}

export async function getCurrentWebSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(WEB_SESSION_COOKIE)?.value;
  const payload = await verifySessionToken(token, getSessionSecret());
  if (!payload) return null;

  if (isDatabaseConfigured()) {
    try {
      const db = getDb();
      const [row] = await db
        .select({
          status: users.status,
          email: users.email,
          handle: users.handle,
          role: users.role,
          emailVerified: users.emailVerified,
          imageKey: users.imageKey,
        })
        .from(users)
        .where(eq(users.id, payload.sub))
        .limit(1);

      if (!row || row.status !== "active") {
        return null;
      }

      return {
        ...payload,
        email: row.email,
        handle: row.handle,
        role: row.role,
        emailVerified: row.emailVerified,
        imageUrl: row.imageKey ?? null,
      };
    } catch {
      return null;
    }
  }

  return payload;
}

export function clearWebSessionCookie() {
  return {
    name: WEB_SESSION_COOKIE,
    value: "",
    options: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax" as const,
      path: "/",
      maxAge: 0,
    },
  };
}
