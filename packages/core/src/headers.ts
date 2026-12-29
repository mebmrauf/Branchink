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
    "img-src 'self' data: https:",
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
  ];

  if (!options.isDev) {
    headers.push({ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" });
  }

  return headers;
}
