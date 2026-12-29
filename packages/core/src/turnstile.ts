/**
 * Canonical Cloudflare Turnstile server-side Siteverify helper.
 * Fails closed on network errors, unexpected actions, or unapproved hostnames.
 */
export interface TurnstileVerifyResult {
  ok: boolean;
  reason?: string;
}

export async function verifyTurnstileToken(params: {
  token: string | undefined;
  secretKey: string | undefined;
  expectedAction: string;
  expectedHostnamesCsv: string | undefined;
  remoteIp?: string;
}): Promise<TurnstileVerifyResult> {
  // When secret is unset in local development, explicitly skip verification.
  if (!params.secretKey) {
    return { ok: true, reason: "turnstile_not_configured" };
  }

  const allowedHostnames = new Set(
    (params.expectedHostnamesCsv ?? "")
      .split(",")
      .map((h) => h.trim())
      .filter(Boolean)
  );

  if (
    typeof params.token !== "string" ||
    params.token.length === 0 ||
    params.token.length > 2048 ||
    allowedHostnames.size === 0
  ) {
    return { ok: false, reason: "invalid_token_or_host_config" };
  }

  try {
    const body = new URLSearchParams({
      secret: params.secretKey,
      response: params.token,
    });
    if (params.remoteIp) body.set("remoteip", params.remoteIp);

    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      signal: AbortSignal.timeout(10_000),
      body,
    });

    if (!res.ok) return { ok: false, reason: `siteverify_${res.status}` };
    const data = (await res.json()) as { success?: boolean; action?: string; hostname?: string };
    if (!data.success) return { ok: false, reason: "verification_failed" };
    if (data.action !== params.expectedAction) return { ok: false, reason: "action_mismatch" };
    if (!data.hostname || !allowedHostnames.has(data.hostname)) {
      return { ok: false, reason: "hostname_mismatch" };
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: "siteverify_error" };
  }
}
