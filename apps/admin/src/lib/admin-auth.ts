import { cookies } from "next/headers";
import { signSessionToken, verifySessionToken, type SessionPayload } from "@branchink/core";

export const ADMIN_SESSION_COOKIE =
  process.env.NODE_ENV === "production" ? "__Host-bk_admin_session" : "bk_admin_session";

const ADMIN_SESSION_TTL_MS = 1000 * 60 * 60 * 8; // 8 hours (stricter than public site)

function getAdminSessionSecret(): string {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (secret && secret.length >= 16) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("ADMIN_SESSION_SECRET must be set (min 16 chars) in production.");
  }
  return "dev-only-insecure-admin-session-secret-change-in-env";
}

export function getAdminEnvCredentials(): { email: string; password: string } | null {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) return null;
  return { email, password };
}

export async function createAdminSessionCookie(email: string) {
  const token = await signSessionToken(
    {
      sub: "env-admin",
      role: "admin",
      email,
      exp: Date.now() + ADMIN_SESSION_TTL_MS,
    },
    getAdminSessionSecret()
  );

  return {
    name: ADMIN_SESSION_COOKIE,
    value: token,
    options: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict" as const,
      path: "/",
      maxAge: Math.floor(ADMIN_SESSION_TTL_MS / 1000),
    },
  };
}

export async function getCurrentAdminSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(ADMIN_SESSION_COOKIE)?.value;
  const session = await verifySessionToken(token, getAdminSessionSecret());
  if (!session || session.role !== "admin") return null;
  return session;
}

export function clearAdminSessionCookie() {
  return {
    name: ADMIN_SESSION_COOKIE,
    value: "",
    options: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict" as const,
      path: "/",
      maxAge: 0,
    },
  };
}
