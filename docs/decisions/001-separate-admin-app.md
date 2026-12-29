# ADR 001: Separate Admin App (`apps/admin`)

- **Status:** Accepted
- **Date:** 2026-12-29

## Context
Branchink needs moderation, user management, and immutable audit log access without expanding the attack surface of the public blog (`branchink.bmrauf.me`).

## Decision
Deploy `apps/admin` as a **completely separate Next.js app / Cloudflare Worker** served on `branchink-admin.bmrauf.me` (`http://admin.localhost:3000` locally; 1st-level subdomain fits Cloudflare free Universal SSL), with:
- Separate `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `ADMIN_SESSION_SECRET` env vars.
- Host-only `SameSite=Strict` cookies (no shared wildcard domain cookie).
- Separate least-privilege database URL (`ADMIN_DATABASE_URL`).
- Zero admin UI or logic imported by `apps/web`.

## Consequences
- Slightly more monorepo config, dramatically stronger trust-boundary isolation and smaller public client bundles.
