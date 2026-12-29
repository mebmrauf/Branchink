/**
 * Lightweight GitHub OAuth 2.0 helper (Web Crypto + fetch only).
 * Zero external SDK overhead, compatible with Cloudflare Workers and Node.
 */

export type OAuthProvider = "github";

export interface OAuthProfile {
  provider: OAuthProvider;
  providerAccountId: string;
  email: string;
  name: string;
  suggestedHandle: string;
  avatarUrl: string | null;
}

export function isOAuthProvider(value: string): value is OAuthProvider {
  return value === "github";
}

export function isValidGitHubAvatarUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && parsed.hostname === "avatars.githubusercontent.com";
  } catch {
    return false;
  }
}

export function sanitizeHandleBase(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24);
  return cleaned.length >= 3 ? cleaned : `writer-${cleaned || "user"}`.slice(0, 24);
}

export function buildOAuthAuthorizeUrl(params: {
  provider: OAuthProvider;
  clientId: string;
  redirectUri: string;
  state: string;
}): string {
  const url = new URL("https://github.com/login/oauth/authorize");
  url.searchParams.set("client_id", params.clientId);
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("scope", "read:user user:email");
  url.searchParams.set("state", params.state);
  return url.toString();
}

export async function exchangeOAuthCodeForProfile(params: {
  provider: OAuthProvider;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  code: string;
}): Promise<{ ok: true; profile: OAuthProfile } | { ok: false; error: string }> {
  try {
    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "User-Agent": "BranchInk",
      },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        client_id: params.clientId,
        client_secret: params.clientSecret,
        code: params.code,
        redirect_uri: params.redirectUri,
      }),
    });
    if (!tokenRes.ok) return { ok: false, error: "github_token_exchange_failed" };
    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) return { ok: false, error: "github_missing_access_token" };

    const authHeaders = {
      Authorization: `Bearer ${tokenData.access_token}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "BranchInk",
    };

    const [userRes, emailsRes] = await Promise.all([
      fetch("https://api.github.com/user", { headers: authHeaders, signal: AbortSignal.timeout(10_000) }),
      fetch("https://api.github.com/user/emails", { headers: authHeaders, signal: AbortSignal.timeout(10_000) }),
    ]);
    if (!userRes.ok || !emailsRes.ok) return { ok: false, error: "github_profile_fetch_failed" };

    const ghUser = (await userRes.json()) as {
      id?: number;
      login?: string;
      name?: string | null;
      avatar_url?: string | null;
    };
    const ghEmails = (await emailsRes.json()) as Array<{
      email: string;
      primary: boolean;
      verified: boolean;
    }>;

    const primaryVerified =
      ghEmails.find((e) => e.primary && e.verified) ?? ghEmails.find((e) => e.verified);
    if (!ghUser.id || !primaryVerified?.email) {
      return { ok: false, error: "github_verified_email_required" };
    }

    const email = primaryVerified.email.trim().toLowerCase();
    return {
      ok: true,
      profile: {
        provider: "github",
        providerAccountId: String(ghUser.id),
        email,
        name: (ghUser.name || ghUser.login || email.split("@")[0] || "Writer").slice(0, 80),
        suggestedHandle: sanitizeHandleBase(ghUser.login || email.split("@")[0] || "writer"),
        avatarUrl: ghUser.avatar_url ?? null,
      },
    };
  } catch {
    return { ok: false, error: "oauth_network_error" };
  }
}
