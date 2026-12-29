/**
 * Baseline defense-in-depth HTTP security headers shared by apps/web and apps/admin.
 */
export function buildSecurityHeaders(options: { isDev: boolean; allowTurnstile?: boolean }): Array<{ key: string; value: string }> {
  const scriptSrc = [
    "'self'",
    "'unsafe-inline'",
    ...(options.isDev ? ["'unsafe-eval'"] : []),
    ...(options.allowTurnstile ? ["https://challenges.cloudflare.com"] : []),
  ].join(" ");

  const frameSrc = options.allowTurnstile ? "https://challenges.cloudflare.com" : "'none'";

  const csp = [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    `connect-src 'self' https://challenges.cloudflare.com https://api.cloudinary.com${options.isDev ? " ws: wss:" : ""}`,
    `frame-src ${frameSrc}`,
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");

  const headers: Array<{ key: string; value: string }> = [
    { key: "Content-Security-Policy", value: csp },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    { key: "Accept-CH", value: "Sec-CH-UA-Model, Sec-CH-UA-Platform, Sec-CH-UA-Platform-Version" },
  ];

  if (!options.isDev) {
    headers.push({ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" });
  }

  return headers;
}

/**
 * Defense-in-depth CSRF origin guard for cookie-authenticated mutations.
 * Blocks cross-site POST/PATCH/DELETE requests using Origin and Fetch Metadata headers.
 */
export function verifySameOriginRequest(request: Request, configuredAppUrl?: string): boolean {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "same-site" && fetchSite !== "none") {
    return false;
  }

  const origin = request.headers.get("origin");
  if (!origin) {
    return true;
  }

  try {
    const originHost = new URL(origin).host.toLowerCase();
    const requestHost = (request.headers.get("host") ?? new URL(request.url).host).toLowerCase();
    if (originHost === requestHost) return true;

    if (configuredAppUrl) {
      const configuredHost = new URL(configuredAppUrl).host.toLowerCase();
      if (originHost === configuredHost) return true;
    }

    return false;
  } catch {
    return false;
  }
}
