# BranchInk

> **Publish once. Keep it true.**  
> Living, forkable posts with immutable Editions, readable diffs, reader suggestions that earn co-author credit, and clean forks.

- **Live site:** [branchink.bmrauf.me](https://branchink.bmrauf.me)
- **Project report:** [PROJECT_REPORT.md](PROJECT_REPORT.md)
- **Isolated admin console:** `branchink-admin.bmrauf.me` (strictly `noindex` / `Disallow: /`)

---

## Screenshots

| Hero & Interactive Diff Preview | Living Post Editions & Co-authors |
| :---: | :---: |
| ![BranchInk Hero](assets/screenshots/hero.png) | ![BranchInk Editions](assets/screenshots/post-editions.png) |

| Explore, Search & Bounded Topics | Profile & Full-Width README.md |
| :---: | :---: |
| ![BranchInk Search](assets/screenshots/explore-search.png) | ![BranchInk Profile README](assets/screenshots/profile-readme.png) |

---

## Highlights

- **Immutable Editions & Visual Diffs:** Update a post with a short changelog note (`v1`, `v2`, ...) while keeping every earlier Edition readable. Highlight factual fixes with mistake-correction badges and compare any two versions right in the browser.
- **Paragraph Patches & Co-authors:** Readers propose targeted fixes, updates, sources, or counterpoints directly against a paragraph. Accepting a patch publishes a new Edition and automatically credits the contributor as a co-author.
- **One-Click Forks:** Spin up your own take on any guide while keeping lineage linked back to the original Edition.
- **Freshness & Writing Trail:** Track which stack version a post was last verified on, let readers flag outdated guides, and optionally display lightweight drafting history captured in the editor.
- **Rich Profiles & Social Feed:** GitHub-style `README.md` with safe images and SVG badges, followers, bookmarks, following-only feed, post visibility (`Public`, `Followers only`, `Private`), and live inline handle availability checks.
- **Modern Account Security:** Email + Password (salted PBKDF2-SHA256), Resend email verification, GitHub OAuth, **Signed-in Devices** with remote logout and Client Hints detection, **TOTP 2FA** (direct `otpauth://` app link + downloadable `.txt` recovery codes), and **WebAuthn Passkeys** (platform-authenticator detection).
- **Live Web Push & Swipe Gestures:** Workers-native RFC 8291/8292 encrypted push alerts, swipe-to-delete notifications with an optional "Don't ask me again" preference, mobile floating bottom dock, and zero-flash System/Light/Dark themes.
- **Client-Side Image Pipeline:** Accepts JPG, PNG, WebP, GIF, and iPhone HEIC/HEIF photos, optimizes them to WebP locally, previews via `blob:` URLs, uploads to Cloudinary only on save/publish, and cleans up replaced avatars after DB commit.
- **Isolated Admin Console:** Separate Cloudflare Worker with 7 horizontal tabs (`Overview`, `Moderation`, `Users`, `Posts`, `Activity`, `Maintenance`, `Security`), reload-free moderation, resolved post/user labels, light/dark/system theme, failed-login audit logs, and dedicated admin 2FA and passkeys.

---

## Architecture

Public users and administrators run as **two completely isolated Next.js 16 App Router applications** deployed as separate Cloudflare Workers with separate cookies, signing secrets, rate limiters, and databases/roles.

```mermaid
flowchart TD
    Reader["Public Reader / Author"] --> Web["apps/web (branchink.bmrauf.me)"]
    Admin["Admin / Moderator"] --> AdminApp["apps/admin (branchink-admin.bmrauf.me)"]

    Web --> Neon[("Neon PostgreSQL (Singapore)")]
    AdminApp --> Neon
    Web --> Resend["Resend API (Email Outbox)"]
    Web --> Turnstile["Cloudflare Turnstile"]
    Web --> Cloudinary["Cloudinary (folder: branchink)"]
    Web --> Push["Web Push (RFC 8291 / 8292)"]
```

---

## Monorepo Structure

```text
Branchink/
├── apps/
│   ├── web/            # Public Next.js App Router site (localhost:3000)
│   └── admin/          # Isolated Next.js Admin Console (admin.localhost:3000)
├── packages/
│   ├── core/           # Pure shared utilities: Web Crypto, TOTP, Web Push, Zod, Markdown, diff, headers
│   ├── db/             # Drizzle schema, Neon HTTP client, email outbox, rate limits, seeds
│   └── ui/             # Reusable accessible React UI primitives (Button, Badge, Card, Logo)
├── scripts/
│   └── dev-proxy.mjs   # Local host-header router for localhost:3000 & admin.localhost:3000
├── tests/e2e/          # Live smoke test suite
└── .github/            # CI, security workflows, and PR template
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
- `DATABASE_URL`: Neon PostgreSQL connection string (`ap-southeast-1` Singapore recommended)
- `SESSION_SECRET` & `ADMIN_SESSION_SECRET`: independent random secrets (`openssl rand -hex 32`)
- `ADMIN_EMAIL` & `ADMIN_PASSWORD`: credentials for `admin.localhost:3000`
- `RESEND_API_KEY`: email verification and password resets
- Optional: `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`, Turnstile keys, Cloudinary keys, and VAPID keys for Web Push

### 3. Push schema & start locally
```bash
npm run db:push
npm run dev
```
Open:
- Public site: **http://localhost:3000**
- Admin console: **http://admin.localhost:3000**

---

## Checks & Builds

```bash
npm run typecheck       # Strict TypeScript across all 5 workspaces
npm test                # 34 unit tests (crypto, TOTP, Web Push, XSS, CSRF, diff, rate limits)
npm run test:e2e        # Live smoke tests against production
npm run build:cf:web    # Cloudflare Workers bundle for apps/web
npm run build:cf:admin  # Cloudflare Workers bundle for apps/admin
```

---

## Documentation & Policies

- [Project Report](PROJECT_REPORT.md)
- [Contributing & PR Workflow](CONTRIBUTING.md)
- [Security Policy](SECURITY.md)
- [MIT License](LICENSE)

*Note: The original PHP/MySQL prototype (`UngaBunga-Blog`) is preserved on branch `legacy/php-v1` and tag `v0-legacy-php`.*
