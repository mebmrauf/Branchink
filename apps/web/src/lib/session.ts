import { cookies, headers } from "next/headers";
import { and, eq, gt, isNull } from "drizzle-orm";
import {
  constantTimeEqual,
  parseDeviceFromUserAgent,
  sha256Hex,
  signSessionToken,
  verifySessionToken,
  type SessionPayload,
} from "@branchink/core";
import { getDb, isDatabaseConfigured, userSessions, users } from "@branchink/db";

export const WEB_SESSION_COOKIE = process.env.NODE_ENV === "production" ? "__Host-bk_session" : "bk_session";
export const TWO_FACTOR_PENDING_COOKIE =
  process.env.NODE_ENV === "production" ? "__Host-bk_2fa_pending" : "bk_2fa_pending";
export const TWO_FACTOR_SETUP_COOKIE =
  process.env.NODE_ENV === "production" ? "__Host-bk_2fa_setup" : "bk_2fa_setup";
export const WEBAUTHN_CHALLENGE_COOKIE =
  process.env.NODE_ENV === "production" ? "__Host-bk_webauthn" : "bk_webauthn";

const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const LAST_SEEN_THROTTLE_MS = 1000 * 60 * 5; // 5 minutes

export function getWebSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length >= 16) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET must be set (min 16 chars) in production.");
  }
  return "dev-only-insecure-web-session-secret-change-in-env";
}

function cookieBaseOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

export async function createWebSessionCookie(
  user: {
    id: string;
    email: string;
    handle: string;
    role: SessionPayload["role"];
  },
  request?: Request
): Promise<{ name: string; value: string; options: Record<string, unknown>; sid: string }> {
  const sid = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  if (isDatabaseConfigured()) {
    try {
      const ua = request?.headers.get("user-agent") ?? null;
      const ip = request?.headers.get("cf-connecting-ip") ?? "unknown";
      const device = parseDeviceFromUserAgent(ua, {
        model: request?.headers.get("sec-ch-ua-model"),
        platform: request?.headers.get("sec-ch-ua-platform"),
        platformVersion: request?.headers.get("sec-ch-ua-platform-version"),
      });
      const ipHash = (await sha256Hex(ip)).slice(0, 16);
      const db = getDb();
      await db.insert(userSessions).values({
        id: sid,
        userId: user.id,
        deviceLabel: device.deviceLabel,
        browser: device.browser,
        os: device.os,
        ipHash,
        expiresAt,
      });
    } catch (err) {
      console.error(
        JSON.stringify({
          message: "user_sessions insert failed",
          error: err instanceof Error ? err.message : "unknown",
        })
      );
    }
  }

  const token = await signSessionToken(
    {
      sub: user.id,
      sid,
      email: user.email,
      handle: user.handle,
      role: user.role,
      exp: expiresAt.getTime(),
    },
    getWebSessionSecret()
  );

  return {
    name: WEB_SESSION_COOKIE,
    value: token,
    sid,
    options: cookieBaseOptions(Math.floor(SESSION_TTL_MS / 1000)),
  };
}

export async function revokeWebSession(sid: string, userId?: string): Promise<boolean> {
  if (!isDatabaseConfigured() || !sid) return false;
  const db = getDb();
  const whereClause = userId
    ? and(eq(userSessions.id, sid), eq(userSessions.userId, userId), isNull(userSessions.revokedAt))
    : and(eq(userSessions.id, sid), isNull(userSessions.revokedAt));
  const updated = await db
    .update(userSessions)
    .set({ revokedAt: new Date() })
    .where(whereClause)
    .returning({ id: userSessions.id });
  return updated.length > 0;
}

export async function getCurrentWebSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(WEB_SESSION_COOKIE)?.value;
  const payload = await verifySessionToken(token, getWebSessionSecret());
  if (!payload) return null;

  if (isDatabaseConfigured()) {
    try {
      const db = getDb();

      if (payload.sid) {
        const [sess] = await db
          .select({
            id: userSessions.id,
            deviceLabel: userSessions.deviceLabel,
            revokedAt: userSessions.revokedAt,
            expiresAt: userSessions.expiresAt,
            lastSeenAt: userSessions.lastSeenAt,
          })
          .from(userSessions)
          .where(
            and(
              eq(userSessions.id, payload.sid),
              eq(userSessions.userId, payload.sub),
              isNull(userSessions.revokedAt),
              gt(userSessions.expiresAt, new Date())
            )
          )
          .limit(1);

        if (!sess) {
          return null;
        }

        const hdrs = await headers();
        const richerDevice = parseDeviceFromUserAgent(hdrs.get("user-agent"), {
          model: hdrs.get("sec-ch-ua-model"),
          platform: hdrs.get("sec-ch-ua-platform"),
          platformVersion: hdrs.get("sec-ch-ua-platform-version"),
        });
        const shouldUpgradeLabel =
          Boolean(hdrs.get("sec-ch-ua-model")) && richerDevice.deviceLabel !== sess.deviceLabel;

        if (shouldUpgradeLabel || Date.now() - sess.lastSeenAt.getTime() > LAST_SEEN_THROTTLE_MS) {
          await db
            .update(userSessions)
            .set({
              lastSeenAt: new Date(),
              ...(shouldUpgradeLabel
                ? {
                    deviceLabel: richerDevice.deviceLabel,
                    browser: richerDevice.browser,
                    os: richerDevice.os,
                  }
                : {}),
            })
            .where(eq(userSessions.id, sess.id));
        }
      }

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
    options: cookieBaseOptions(0),
  };
}

/**
 * Signed, short-lived HttpOnly cookie for multi-step flows (2FA login, 2FA setup, WebAuthn challenges).
 * Keeps auth state completely stateless across Cloudflare Worker isolates.
 */
async function signRawValue(encoded: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(`bk-ephemeral:${getWebSessionSecret()}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(encoded)));
  let binary = "";
  for (const b of sig) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function createSignedTempCookie(
  name: string,
  data: Record<string, unknown>,
  ttlSeconds = 300
): Promise<{ name: string; value: string; options: Record<string, unknown> }> {
  const payload = JSON.stringify({ ...data, exp: Date.now() + ttlSeconds * 1000 });
  const encoded = btoa(unescape(encodeURIComponent(payload)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  const sig = await signRawValue(encoded);
  return {
    name,
    value: `${encoded}.${sig}`,
    options: cookieBaseOptions(ttlSeconds),
  };
}

export async function readSignedTempCookie<T extends Record<string, unknown>>(
  raw: string | undefined
): Promise<T | null> {
  if (!raw) return null;
  const dot = raw.indexOf(".");
  if (dot <= 0 || dot !== raw.lastIndexOf(".")) return null;
  const encoded = raw.slice(0, dot);
  const providedSig = raw.slice(dot + 1);
  const expectedSig = await signRawValue(encoded);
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

export function clearSignedTempCookie(name: string) {
  return {
    name,
    value: "",
    options: cookieBaseOptions(0),
  };
}
