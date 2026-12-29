# Cloudflare Workers Deployment Guide

Branchink deploys as **two isolated Cloudflare Workers** using `@opennextjs/cloudflare` (Next.js 16.5.3, `compatibility_date: 2026-12-29`, `nodejs_compat`, Logs + Traces observability, and `placement.region: "aws:ap-southeast-1"` matching Neon Singapore).

| Worker | Custom Domain | Secrets Bound |
| :--- | :--- | :--- |
| `branchink-web` | `https://branchink.bmrauf.me` | `DATABASE_URL`, `SESSION_SECRET`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `TURNSTILE_SECRET_KEY` |
| `branchink-admin` | `https://branchink-admin.bmrauf.me` | `ADMIN_DATABASE_URL` (or `DATABASE_URL`), `ADMIN_SESSION_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` |

> Never put secret values in `wrangler.jsonc` or git. Upload them exclusively with `wrangler secret put`.

## 1. Upload Secrets (Public Worker)
```bash
npx wrangler secret put DATABASE_URL --config apps/web/wrangler.jsonc
npx wrangler secret put SESSION_SECRET --config apps/web/wrangler.jsonc
npx wrangler secret put RESEND_API_KEY --config apps/web/wrangler.jsonc
npx wrangler secret put RESEND_FROM_EMAIL --config apps/web/wrangler.jsonc
npx wrangler secret put CLOUDINARY_CLOUD_NAME --config apps/web/wrangler.jsonc
npx wrangler secret put CLOUDINARY_API_KEY --config apps/web/wrangler.jsonc
npx wrangler secret put CLOUDINARY_API_SECRET --config apps/web/wrangler.jsonc
```
*(Optional when Turnstile is enabled: upload `TURNSTILE_SECRET_KEY`. Production `TURNSTILE_HOSTNAMES` in `apps/web/wrangler.jsonc` is already locked to `branchink.bmrauf.me`, excluding `localhost`.)*

## 2. Upload Secrets (Isolated Admin Worker)
```bash
npx wrangler secret put DATABASE_URL --config apps/admin/wrangler.jsonc
npx wrangler secret put ADMIN_SESSION_SECRET --config apps/admin/wrangler.jsonc
npx wrangler secret put ADMIN_EMAIL --config apps/admin/wrangler.jsonc
npx wrangler secret put ADMIN_PASSWORD --config apps/admin/wrangler.jsonc
```

## 3. Deploy Both Workers
```bash
npm run deploy:cf:web
npm run deploy:cf:admin
```

## 4. Recommended Production Hardening
1. Put **Cloudflare Zero Trust Access** in front of `branchink-admin.bmrauf.me` (free up to 50 users) so unauthorized traffic never reaches the Admin Worker.
*(Why `branchink-admin.bmrauf.me` instead of `admin.branchink.bmrauf.me`? Cloudflare free Universal SSL covers `*.bmrauf.me`, not 4th-level `*.*.bmrauf.me` hostnames.)*
2. Create a least-privilege Postgres role for `branchink_public` (no `UPDATE` on `users.role`, no read/delete on `audit_logs`).
3. Verify `/api/health` on both domains returns `{ ok: true, databaseConfigured: true }`.
4. Confirm Workers Logs and Traces are streaming inside the Cloudflare Dashboard.
