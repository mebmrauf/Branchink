# ADR 004: Next.js App Router + `@opennextjs/cloudflare`

- **Status:** Accepted
- **Date:** 2026-12-29

## Context
We target Cloudflare Workers for production hosting while preferring the standard Next.js App Router toolchain over Vite-based alternatives.

## Decision
Build both `apps/web` and `apps/admin` with **Next.js App Router**, using **`@opennextjs/cloudflare`** for Cloudflare Workers packaging (`open-next.config.ts` + `wrangler.jsonc` with `nodejs_compat`).

## Consequences
- Familiar Next.js developer experience (`next dev` locally, standard `next/*` APIs).
- Pre-rendering Markdown on write and computing diffs client-side keeps Worker CPU usage well inside free-tier limits.
