# Contributing to Branchink

Thank you for checking out Branchink! This repository follows a **PR-only workflow** — `main` is protected on GitHub and direct pushes are blocked.

## Branch Workflow
1. Create a branch off `main`:
   - `feat/<short-name>` — new features
   - `fix/<short-name>` — bug fixes
   - `sec/<short-name>` — security hardening
   - `docs/<short-name>` — documentation & ADRs
   - `chore/<short-name>` — tooling, dependencies, refactors
2. Keep PRs focused, small, and well-documented.
3. Run checks before opening a PR:
   ```bash
   npm run typecheck
   npm test
   npm run build
   ```
4. Squash-merge after CI checks pass to keep `main` history linear and readable.

## Code & Component Standards
- **Strict TypeScript** (`strict: true`, `noUncheckedIndexedAccess: true`, avoid `any`).
- **Keep packages clean:**
  - `packages/core` — pure, runtime-agnostic logic (must work in both Node.js and Cloudflare Workers).
  - `packages/db` — Drizzle schema and database helpers only.
  - `packages/ui` — reusable, accessible presentational components shared by `web` and `admin`.
- **Never leak admin code into `apps/web`.** Admin credentials, routes, and components belong strictly in `apps/admin`.
- **Security first:** validate all input with Zod, escape/sanitize all rendered content, never commit `.env` or secrets.
- **Document intent:** add or update an ADR in `docs/decisions/` for significant architectural choices.
