# Architecture & Scaling

## Core Concept: Immutable Revisions + Mutable Pointer
A **Living Post** (`posts`) stores only identity, lineage pointers (`forked_from_post_id`, `root_post_id`), counters, and `current_revision_id`. Every published edit creates a new **immutable** row in `post_revisions` (`edition_number`: 1, 2, 3, …) with a SHA-256 content hash and required changelog note for `edition_number > 1`.

**Why this scales to millions of readers:**
- Blogs are ~95% reads and ~5% writes.
- Every published Edition URL is **immutable** and permanently CDN-cacheable (`Cache-Control: public, max-age=31536000, immutable`).
- Only the mutable latest-edition pointer requires short TTL / cache revalidation.
- Visual diffs between Editions are computed **client-side** in the browser from Markdown text, keeping Worker CPU time near zero.

## Data Flow: Community Patch → Co-Authored Edition
1. Reader selects a paragraph block and submits a **Patch** referencing `base_revision_id` and `anchor_block_id`.
2. Author inspects the diff in their Patch Inbox.
3. Accepting a patch atomically:
   - creates a new `post_revisions` row referencing `source_patch_id`,
   - updates `posts.current_revision_id` and increments `edition_count`,
   - records the contributor in `post_coauthors`, and
   - marks the patch `accepted`.
4. If the post advanced since `base_revision_id`, conflict detection flags it for review instead of silently overwriting newer edits.

## Local Multi-Origin Dev Routing
`scripts/dev-proxy.mjs` listens on `127.0.0.1:3000` and routes strictly by `Host` header:
- `localhost:3000` → `apps/web` (`127.0.0.1:3001`)
- `admin.localhost:3000` → `apps/admin` (`127.0.0.1:3002`)
- Unknown host headers → `403 Forbidden`

In production on Cloudflare Workers, each subdomain routes straight to its own isolated Worker (`branchink-web` and `branchink-admin`).

## Scaling Roadmap (\$0 → 1M+ MAU)
| Stage | Traffic | Strategy |
| :--- | :--- | :--- |
| **Stage 1 (Launch)** | 0 – 10k MAU | Free tiers: Neon Free (1 GB, 100 CU-hr/mo), Workers Free, Cloudinary Free (`branchink` folder), Resend Free (3k/mo), Turnstile (unlimited), Postgres FTS (`tsvector` + GIN) |
| **Stage 2 (Growth)** | 10k – 200k MAU | Workers Paid (\$5/mo), Neon Launch + Hyperdrive pooling, Cloudflare Queues fan-out, Cloudinary Plus/Pro CDN |
| **Stage 3 (Scale)** | 1M+ MAU | Read replicas, 95%+ CDN hit rate, partitioned `audit_logs` & `notifications`, dedicated search engine (Typesense/Meilisearch) |
