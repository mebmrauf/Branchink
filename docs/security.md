# Security & Threat Model

Branchink applies **defense-in-depth** across authentication, rendering, database access, admin isolation, and edge traffic.

## Trust Boundaries
1. **Anonymous / Public Visitors → `apps/web`** (untrusted input, high scraping/spam risk).
2. **Authenticated Authors → `apps/web`** (can publish/edit *own* content and submit patches; cannot mutate roles, status, or read `audit_logs`).
3. **Administrators → `apps/admin`** (separate origin, separate bundle, separate session secret & cookie, separate DB role; gated by Cloudflare Zero Trust Access in production).
4. **Cloudinary Media Storage (`folder: branchink`)** (signed server-side uploads only, raster formats `jpg, jpeg, png, webp, gif` only, SVG blocked to prevent XSS, max 5 MB).

## Mitigations
| Threat | Implementation |
| :--- | :--- |
| **SQL Injection** | 100% Drizzle ORM parameterized queries; zero raw string SQL concatenation. |
| **XSS** | `packages/core/src/markdown.ts` escapes all raw HTML **before** emitting strictly allowlisted tags and validates URL schemes (`https:`, `http:`, relative `/` only, blocking `javascript:` & `data:`). |
| **Password Storage** | Salted **Web Crypto PBKDF2-SHA256** (`100,000` iterations, 16-byte random salt) verified via constant-time comparison (`timingSafeEqual` after SHA-256). Minimum 8-character passwords enforced by Zod. |
| **Session & CSRF** | HMAC-SHA256 signed cookies (`HttpOnly`, `SameSite=Lax` public / `SameSite=Strict` admin, `Secure` & `__Host-` prefix in prod, **no `Domain=` attribute** so cookies never leak across subdomains). Origin check on state-changing requests. |
| **Admin Takeover** | Credentials sourced exclusively from `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `apps/admin` env (never hardcoded, never present in `apps/web`). Verified via constant-time SHA-256 digest comparison. Every admin action appends to immutable `audit_logs`. |
| **Bots & Abuse** | Canonical Cloudflare Turnstile server-side Siteverify helper (`packages/core/src/turnstile.ts`) checking `success`, `action`, and exact deployment `hostname` allowlist; fails closed. |
| **Security Headers** | Centralized CSP (`frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`), `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and HSTS in production. |
| **Keyset Pagination & Caps** | All feeds use cursor pagination + bounded payload sizes via Zod schemas to prevent memory/CPU DoS. |
| **Secrets Hygiene** | `.env` and `.dev.vars` are gitignored; CI runs `gitleaks` on every PR and weekly. |

## Production Checklist Before Launch
- [ ] Set distinct 64-char random `SESSION_SECRET` and `ADMIN_SESSION_SECRET` via `wrangler secret put`.
- [ ] Configure least-privilege Postgres roles (`branchink_public` vs `branchink_admin`).
- [ ] Enable Cloudflare Zero Trust Access in front of `admin.branchink.bmrauf.me`.
- [ ] Configure Turnstile widget with exact production hostname allowlist (exclude `localhost` and `127.0.0.1`).
- [ ] Enable Cloudflare Workers Logs, Traces, and WAF custom rate-limiting rules.
