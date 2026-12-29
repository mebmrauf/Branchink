# BranchInk Project Report

**Author:** B M Rauf ([bmrauf.me](https://bmrauf.me))  
**Live site:** [branchink.bmrauf.me](https://branchink.bmrauf.me)  
**Repository:** [github.com/mebmrauf/Branchink](https://github.com/mebmrauf/Branchink)  
**License:** MIT

---

## The Story Behind BranchInk

I started thinking about this project after looking back at an old blog prototype I never finished (`UngaBunga-Blog`, still archived on the `legacy/php-v1` branch). At first I thought about just finishing it as a regular blog app, the classic CRUD setup where you write a post, save it to a database, and display it on a page.

Honestly, building another plain blog in 2026 felt pointless. There are already a thousand tutorials showing how to make one, and the web does not need another place where articles get published once and slowly go out of date. So instead of repeating the same formula, I asked myself a simpler question: what actually annoys me when I read technical posts online?

Every developer has been there. You find a great guide from two years ago, follow every step, and hit a wall because one library changed or one flag got deprecated. If someone noticed the mistake, they probably left a comment near the bottom that nobody scrolls down to read. Or the author quietly edited the post without telling anyone what changed. GitHub solves that problem nicely for code, but asking writers and readers to open a pull request just to fix a paragraph feels heavy and intimidating.

That gap is where **BranchInk** came from. The tagline says it simply: **Publish once. Keep it true.**

---

## The Idea and What It Aims to Do

BranchInk brings the best habits of version control to everyday writing, while keeping the interface friendly enough that you never have to touch Git.

The main goals from day one were straightforward:

1. **Make updates honest and readable.** Instead of overwriting old text silently, every update creates a new immutable **Edition** (`v1`, `v2`, `v3`) with a short note explaining what changed and why. Readers can switch between Editions and inspect a clear visual diff right in the browser.
2. **Turn readers into contributors.** Anyone can highlight a section of a post and suggest a fix, update, source, or counterpoint as a lightweight **Patch**. When the author accepts it, a new Edition is published automatically and the reader earns real **co-author credit**.
3. **Allow clean forks without stealing credit.** If a writer wants to adapt a guide for their own stack or region, they can **fork** the post in one click. The fork stays visibly linked back to the original Edition so both perspectives live side by side.
4. **Stay fast, safe, and free-tier friendly.** Every design choice assumes we start on free plans (Cloudflare Workers, Neon Postgres, Resend, Cloudinary, Turnstile) without backing ourselves into a corner if traffic ever climbs into the millions.
5. **Show real engineering craft.** Because this is also a standout portfolio project, I wanted the code, architecture, security posture, and UI polish to look like something built for actual users rather than a weekend mockup.

---

## Where BranchInk Takes a Different Path

Most blogging platforms treat an article like a printed magazine page. Once it is out, it sits there collecting dust. BranchInk treats a post more like a living field note that matures with the community.

- **Immutable history instead of silent edits:** Earlier Editions stay readable permanently, and factual fixes can carry an explicit mistake-correction badge. Readers trust a guide more when they can see what got fixed.
- **Freshness stamps and outdated flags:** Authors attach the stack they verified against (for example, `Next.js 16`, `PostgreSQL 16`). If readers notice advice stopped working, they can flag that Edition as outdated. Once enough flags arrive, a calm warning badge appears automatically.
- **Writing Trail (opt-in authenticity):** The editor quietly tracks lightweight drafting metrics (session count, minutes spent, snapshot count) so readers can tell thoughtful human writing apart from copy-pasted noise.
- **Creator profiles that feel alive:** Users get a customizable GitHub-style `README.md` right on their profile with support for safe images and SVG badges, alongside followers, bookmarks, following-only feeds, and post visibility controls (`Public`, `Followers only`, `Private`).
- **One smooth experience across devices:** Desktop gets a crisp fluid layout with zero cramped sidebars; mobile gets a glassmorphic floating bottom dock for comfortable one-handed use and skips redundant footer chrome. Light, dark, and system themes sync automatically with zero white flash.

---

## Under the Hood

I organized BranchInk as a TypeScript monorepo (`npm` workspaces) split cleanly by responsibility:

- **`apps/web`** serves the public reading, writing, social, and account settings experience at `branchink.bmrauf.me`.
- **`apps/admin`** runs as a completely separate Next.js app at `branchink-admin.bmrauf.me` with its own Worker bundle, custom domain, cookie prefix, signing secret, rate limiter, and strict `noindex` lockdown. Nothing admin-related ships inside the public app.
- **`packages/core`** holds pure, runtime-agnostic helpers shared by both apps: Web Crypto hashing and HMAC sessions, TOTP 2FA encryption, pure Web Crypto Web Push (`RFC 8291` / `RFC 8292`), Zod schemas, safe Markdown parsing, client-side diffing, security headers, CSRF checks, Cloudinary signing, and centralized query limits.
- **`packages/db`** manages the Drizzle ORM schema for Neon PostgreSQL (`ap-southeast-1`, Singapore), durable email outbox helpers, shared atomic rate limits, and seed scripts.
- **`packages/ui`** provides accessible, reusable React primitives (`Button`, `Badge`, `Card`, `Logo`).

### Data Flow and Performance Choices

- **Thin feed queries:** The home feed and search endpoints never pull full Markdown bodies or older Edition payloads. They return compact metadata and hydrate full content only when a reader opens an article.
- **Keyset pagination and FTS:** Feed scrolling uses `(published_at, id)` cursors backed by composite indexes, while search runs on a PostgreSQL `GIN` full-text index (`tsvector`). Every public query, topic chip row, comment tree, and admin table has a hard configured limit so nothing grows unbounded.
- **Edge caching with clean separation:** Public anonymous endpoints use `s-maxage` and `stale-while-revalidate`, while authenticated and admin endpoints strictly return `private, no-store`.
- **Client-side media optimization:** Uploaded screenshots and avatars (including iPhone HEIC/HEIF photos via lazy-loaded decoding) are resized and compressed to WebP right in the browser, previewed locally with `blob:` URLs, and only uploaded to Cloudinary when the user explicitly clicks Save or Publish. Superseded avatars are deleted from Cloudinary strictly after the database update succeeds.
- **Client-side diffs:** Comparing two Editions happens in the reader's browser rather than spending edge Worker CPU time.
- **Zero-reload UX:** Filters, follows, comments, handle availability checks, admin moderation, maintenance actions, and swipe-to-delete notifications all update local state smoothly without jarring full-page reloads.

---

## Keeping Accounts and Data Safe

Security was baked in from the start rather than bolted on at the end:

- **Password & session safety:** Passwords use salted PBKDF2-SHA256 via Web Crypto with constant-time comparisons. Sessions live in HMAC-signed `HttpOnly`, `Secure` cookies backed by the `user_sessions` table so users can inspect every signed-in device (with Client Hints model detection, last active time, and first sign-in time) and log out remotely from any device.
- **Two-Factor Authentication & Passkeys:** Both public accounts and the isolated admin console support TOTP 2FA (AES-256-GCM encrypted secrets, SHA-256 hashed single-use recovery codes, direct `otpauth://` app deep links, and `.txt` recovery-code downloads) plus WebAuthn Passkeys (Face ID, Touch ID, Windows Hello, security keys, with platform-authenticator detection).
- **OAuth & account lifecycle:** GitHub OAuth keeps strict CSRF state cookies, validates avatar hosts, and lets OAuth users add a local password anytime. Email changes require re-verification, and deleting an account cascades cleanly across Postgres and deletes external Cloudinary avatars.
- **Defense against abuse:** Every cookie-authenticated mutation route across both apps enforces `Origin` and `Sec-Fetch-Site` CSRF validation. Public forms pair Cloudflare Turnstile with a honeypot field and submission timing check. Rate limiting runs across three layers: Cloudflare per-PoP bindings, isolate buckets, and shared atomic Postgres counters.
- **XSS & moderation safety:** All Markdown is HTML-escaped before formatting, external badges render inside isolated `<img>` tags, and admin moderation actions require an honest feedback note recorded inside an append-only `audit_logs` table (with hashed IP fingerprints only).

---

## Built on Free Tiers, Ready to Grow

Running the whole production stack on free tiers forced smart engineering decisions that also scale gracefully later:

- **Cloudflare Workers + OpenNext:** Global edge hosting with fast cold starts and separate Worker isolation for public and admin apps.
- **Neon PostgreSQL (Singapore):** Serverless Postgres placed close to South Asian users for lower latency, using stateless HTTP connections safe on edge runtimes.
- **Resend + Durable Outbox:** Verification and password-reset emails are written to an `email_outbox` table first with exponential backoff retries so transient provider 429s never drop a user.
- **Cloudinary:** Signed direct uploads locked to the `branchink` folder, paired with aggressive client-side WebP compression to stretch free storage quotas.
- **Cloudflare Turnstile:** Unlimited free bot protection without annoying visual CAPTCHAs.
- **Web Push via pure Web Crypto:** Direct browser push notifications (`RFC 8291` / `RFC 8292`) running straight inside Workers with zero paid notification vendor.

When traffic eventually outgrows free limits, upgrading mostly means bumping plan tiers or adding queue workers, not rewriting the architecture.

---

## What Is Live Right Now

- Living posts with immutable Editions, readable inline diffs, mistake-correction badges, and freshness stacks.
- Paragraph-anchored community patches with automatic co-author credit and one-click forks with full lineage.
- Rich developer profiles with customizable `README.md`, safe SVG badges, following feed, bookmarks, and post visibility (`Public`, `Followers only`, `Private`).
- Dedicated `/settings` console with top horizontal tabs (`Profile`, `Security`, `Notifications`), inline handle availability checks, Signed-in Devices, TOTP 2FA + `.txt` recovery downloads, Passkeys, and live Web Push notifications.
- Swipe-to-delete notifications with an in-page confirm dialog and a "Don't ask me again" option.
- Installable PWAs for both the public app and the isolated admin console (the admin service worker intentionally performs zero caching).
- Upgraded 7-tab Admin Console (`Overview`, `Moderation`, `Users`, `Posts`, `Activity`, `Maintenance`, `Security`) with reload-free actions, resolved post/user links, accurate open counts, light/dark/system theme sync, and isolated admin 2FA and passkeys.
- Automated CI, security workflows, 34 unit tests covering crypto/Web Push/Markdown XSS/CSRF/rate limits/diffs, and a live E2E smoke test suite.

---

## Trade-offs and Honest Lessons Learned

A few practical moments stood out while building and testing BranchInk live:

- **Unlayered CSS vs Tailwind v4 utilities:** An unlayered `.bk-prose { max-width: 68ch; }` rule quietly beat Tailwind's `max-w-none` utility on profile READMEs and editor previews. Adding `.bk-prose.max-w-none { max-width: none; }` fixed all affected views while keeping post reading columns comfortable.
- **Frozen mobile User-Agent strings:** Modern Android Chrome freezes the UA to `Android 10; K`, which hides the real phone model. Adding `Accept-CH` Client Hints headers lets compatible browsers share richer model and OS details on subsequent requests.
- **Node vs Workers crypto:** Avoiding Node-only push and bcrypt packages saved bundle size and deployment headaches. Pure Web Crypto APIs run identically in unit tests and Cloudflare Workers.
- **Browser `v`-mode regexes:** Modern browsers parse HTML `pattern` attributes strictly under the `v` flag, so unescaped hyphens like `[a-z0-9-]` throw console errors unless written `[a-z0-9\-]`.
- **Silent catch blocks hide real bugs:** Early session tracking swallowed database write errors silently; logging structured failures makes debugging way faster without exposing sensitive details.

---

## What Comes Next

A few natural directions to explore as BranchInk evolves:

- Full-text search highlighting and richer fork tree visualizations on posts with deep lineages.
- Optional email digests for authors with open suggested edits waiting for review.
- Putting Cloudflare Zero Trust Access in front of the admin subdomain as an extra outer gate for team moderation.
- Expanding automated Playwright coverage across mobile viewports, dark/light contrast, and interactive patch workflows.
