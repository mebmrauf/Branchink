# ADR 003: Immutable Editions & Paragraph-Anchored Patches

- **Status:** Accepted
- **Date:** 2026-12-29

## Context
Overwriting post content in place destroys revision history, breaks citations, hides corrections, and prevents safe community collaboration.

## Decision
Store every published version as an **append-only `post_revisions` row** with a sequential `edition_number`, SHA-256 hash, and changelog note. Community **Patches** target a specific `base_revision_id` and paragraph block; accepting a patch creates a new Edition and records contributor credit in `post_coauthors`.

## Consequences
- Permanent CDN caching on Edition URLs.
- Honest revision history and straightforward conflict detection.
- Slightly higher storage usage over time, mitigated by archiving cold revisions to Cloudflare R2 (10 GB free, \$0 egress).
