# BranchInk

> **Living, forkable posts: Git-style evolution for human writing, without GitHub's friction.**

Traditional blogs freeze tutorials and essays in time: mistakes stay unfixed, updates happen silently, and corrections get buried in dead comment sections. **BranchInk** turns every post into a **living document** with immutable Editions, inline visual diffs, paragraph-anchored community Patches, post Forks with lineage, freshness stamps, and an opt-in Writing Trail.

- **Live Public Site:** https://branchink.bmrauf.me
- **Isolated Admin Console:** https://branchink-admin.bmrauf.me (strictly `noindex` / `Disallow: /`)

---

## Why This Exists

| Problem with normal blogs | How BranchInk solves it |
| :--- | :--- |
| Tutorials rot silently | **Editions** (`v1`, `v2`, ...) with required *"What changed & why"* changelogs and *"Mistake corrected"* badges |
| Fixes get buried in comments | **Inline Patches**: highlight any paragraph to propose a fix/update/source; author accepts with automatic co-author credit |
| Hard to explore alternative takes | **One-click Fork** with tracked lineage (`root_post_id` to fork tree) |
| Low-effort spam content | **Writing Trail**: compact drafting snapshots & session history captured in the editor |
| Outdated stack advice | **Freshness Stamps**: *"Verified on [stack] · [date]"* + reader outdated flags |

---

## Architecture Overview

Public readers and administrators live in **two isolated Next.js apps** deployed as separate Cloudflare Workers with separate cookies, secrets, and PostgreSQL roles.

```mermaid
flowchart TD
    Reader["Public Reader / Author"] --> Web["apps/web (branchink.bmrauf.me)"]
    Admin["Admin / Moderator"] --> Access["Cloudflare Zero Trust Access"]
    Access --> AdminApp["apps/admin (branchink-admin.bmrauf.me)"]

    Web --> NeonPub[("Neon PostgreSQL (Singapore)\nbranchink_public role")]
    AdminApp --> NeonAdm[("Neon PostgreSQL (Singapore)\nbranchink_admin role")]
    Web --> Resend["Resend API (Email Verification)"]
    Web --> Turnstile["Cloudflare Turnstile"]
    Web --> Cloudinary["Cloudinary (folder: branchink)"]
```

- **Public site (dev):** `http://localhost:3000`
- **Admin portal (dev):** `http://admin.localhost:3000`
- **Production domains:** `branchink.bmrauf.me` & `branchink-admin.bmrauf.me` on Cloudflare Workers (`@opennextjs/cloudflare`)
- **Database:** Neon PostgreSQL (`ap-southeast-1`, Singapore) + Drizzle ORM
- **Auth & Lifecycle:** Email + Password (min 8 chars, Web Crypto PBKDF2-SHA256), Resend email verification (including verified email changes), forgot/reset password, GitHub & Google OAuth 2.0, full cascading account + media deletion
- **UI & SEO:** Zero-flash Light/Dark theme, responsive archival editorial design, bounded topic/feed discovery, Open Graph + `Article` JSON-LD + `sitemap.xml` + `/llms.txt` + `/feed.xml`
- **Security & Moderation:** Host-only HMAC `HttpOnly` cookies with live DB status enforcement, dual free bot protection (Cloudflare Turnstile + honeypot/timing/rate-limit guard), strict CSP & headers, HTML-escaped Markdown rendering, Zod validation, Admin ban/suspend/restore panel, append-only `audit_logs`, total `noindex` lockdown on admin

---

## Monorepo Structure

```text
Branchink/
├── apps/
│   ├── web/            # Public Next.js App Router site (localhost:3000)
│   └── admin/          # Isolated Next.js Admin Portal (admin.localhost:3000)
├── packages/
│   ├── core/           # Pure shared utilities: crypto, Zod schemas, safe Markdown, diff, headers, Resend, Turnstile
│   ├── db/             # Drizzle schema, Neon serverless client, demo preview fixtures
│   └── ui/             # Reusable accessible React UI primitives (Button, Badge, Card, Logo)
├── docs/
│   ├── design-system.md # Brand mark, 60-30-10 color system & responsive guide
│   ├── architecture.md # System boundaries, caching & scaling roadmap
│   ├── security.md     # Threat model & OWASP defenses
│   └── decisions/      # Architecture Decision Records (ADRs)
├── scripts/
│   └── dev-proxy.mjs   # Local host-header router for localhost:3000 & admin.localhost:3000
└── .github/            # CI, secret-scanning workflows & PR template
```

---

## Quickstart (Local Development)

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
```bash
cp .env.example .env
```
Fill in at minimum:
- `DATABASE_URL`: your Neon PostgreSQL connection string (Singapore / `ap-southeast-1`)
- `SESSION_SECRET` & `ADMIN_SESSION_SECRET`: generate with `openssl rand -hex 32`
- `ADMIN_EMAIL` & `ADMIN_PASSWORD`: credentials for `admin.localhost:3000`
- `RESEND_API_KEY`: for Day-1 email verification

> **Preview Mode:** Both apps run immediately even before `DATABASE_URL` is configured, displaying curated read-only sample living posts so you can explore Editions, visual diffs, lineage, and the editor right away. Write operations cleanly return `503` until `DATABASE_URL` is connected.

### 3. Push schema to Neon PostgreSQL
```bash
npm run db:push
```

### 4. Start both apps locally
```bash
npm run dev
```
Open:
- Public app: **http://localhost:3000**
- Admin portal: **http://admin.localhost:3000**

---

## Verification & Quality Checks

```bash
npm run typecheck   # Strict TypeScript across all workspaces
npm test            # Unit tests for crypto, diff, validation, Markdown XSS safety
npm run build       # Production Next.js builds for both apps
```

Cloudflare Workers builds (ready for deployment):
```bash
npm run build:cf:web
npm run build:cf:admin
```

---

## Documentation

- [Cloudflare Workers Deployment](docs/deployment.md)
- [Design System & Brand Guide](docs/design-system.md)
- [Architecture & Scaling](docs/architecture.md)
- [Security & Threat Model](docs/security.md)
- [Architecture Decision Records (ADRs)](docs/decisions/)
- [Contributing & PR Workflow](CONTRIBUTING.md)

*Note: The original PHP/MySQL prototype (`UngaBunga-Blog`) is preserved on branch `legacy/php-v1` and tag `v0-legacy-php`.*
