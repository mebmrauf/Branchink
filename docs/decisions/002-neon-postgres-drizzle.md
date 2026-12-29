# ADR 002: Neon PostgreSQL + Drizzle ORM

- **Status:** Accepted
- **Date:** 2026-12-29

## Context
Living, forkable posts are strongly relational (posts → immutable revisions → patches → coauthors → forks → comments → tags → audit logs) and benefit from ACID transactions, foreign keys, and built-in full-text search.

## Decision
Use **Neon PostgreSQL (`ap-southeast-1`, Singapore)** with **Drizzle ORM** and `@neondatabase/serverless` (`neon-http`) so database access works identically in Node.js and Cloudflare Workers without raw TCP pool exhaustion.

## Consequences
- Free built-in FTS (`tsvector` + GIN) avoids paid search SaaS at launch.
- Edge-caching immutable Editions offsets Neon's 5-minute scale-to-zero cold start.
