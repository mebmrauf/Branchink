import { cookies } from "next/headers";
import {
  constantTimeEqual,
  signSessionToken,
  verifySessionToken,
  type SessionPayload,
} from "@branchink/core";

export const ADMIN_SESSION_COOKIE =
  process.env.NODE_ENV === "production" ? "__Host-bk_admin_session" : "bk_admin_session";
export const ADMIN_2FA_PENDING_COOKIE =
  process.env.NODE_ENV === "production" ? "__Host-bk_admin_2fa_pending" : "bk_admin_2fa_pending";
export const ADMIN_2FA_SETUP_COOKIE =
  process.env.NODE_ENV === "production" ? "__Host-bk_admin_2fa_setup" : "bk_admin_2fa_setup";
export const ADMIN_WEBAUTHN_COOKIE =
  process.env.NODE_ENV === "production" ? "__Host-bk_admin_webauthn" : "bk_admin_webauthn";

const ADMIN_SESSION_TTL_MS = 1000 * 60 * 60 * 8; // 8 hours (stricter than public site)

export function getAdminSessionSecret(): string {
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

function adminCookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/",
    maxAge: maxAgeSeconds,
  };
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
    options: adminCookieOptions(Math.floor(ADMIN_SESSION_TTL_MS / 1000)),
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
    options: adminCookieOptions(0),
  };
}

async function signAdminRawValue(encoded: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(`bk-admin-ephemeral:${getAdminSessionSecret()}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(encoded)));
  let binary = "";
  for (const b of sig) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function createAdminTempCookie(
  name: string,
  data: Record<string, unknown>,
  ttlSeconds = 300
): Promise<{ name: string; value: string; options: Record<string, unknown> }> {
  const payload = JSON.stringify({ ...data, exp: Date.now() + ttlSeconds * 1000 });
  const encoded = btoa(unescape(encodeURIComponent(payload)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  const sig = await signAdminRawValue(encoded);
  return {
    name,
    value: `${encoded}.${sig}`,
    options: adminCookieOptions(ttlSeconds),
  };
}

export async function readAdminTempCookie<T extends Record<string, unknown>>(
  raw: string | undefined
): Promise<T | null> {
  if (!raw) return null;
  const dot = raw.indexOf(".");
  if (dot <= 0 || dot !== raw.lastIndexOf(".")) return null;
  const encoded = raw.slice(0, dot);
  const providedSig = raw.slice(dot + 1);
  const expectedSig = await signAdminRawValue(encoded);
  if (!(await constantTimeEqual(providedSig, expectedSig))) return null;
  try {
    const padded = encoded.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((encoded.length + 3) % 4);
    const json = decodeURIComponent(escape(atob(padded)));
    const parsed = JSON.parse(json) as T & { exp?: number };
    if (typeof parsed.exp !== "number" || Date.now() >= parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearAdminTempCookie(name: string) {
  return {
    name,
    value: "",
    options: adminCookieOptions(0),
  };
}
