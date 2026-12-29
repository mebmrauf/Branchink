import type { LivingPostDTO } from "@branchink/core";

/**
 * Curated read-only sample posts shown ONLY when DATABASE_URL is not yet configured.
 * Lets reviewers explore Editions, visual diffs, inline patches, and fork lineage live on localhost.
 */
export const DEMO_POSTS: LivingPostDTO[] = [
  {
    id: "demo-post-1",
    slug: "neon-postgres-cloudflare-workers-notes",
    status: "published",
    authorHandle: "bmrauf",
    authorName: "B M Rauf",
    editionCount: 3,
    currentRevisionId: "demo-rev-1-3",
    tags: ["postgres", "cloudflare", "architecture"],
    freshnessStack: ["Next.js 16", "Neon Postgres", "Cloudflare Workers"],
    lastVerifiedAt: "2026-12-27T10:00:00.000Z",
    writingTrail: { sessions: 4, minutes: 94, snapshots: 12 },
    coauthors: [{ handle: "tania", name: "Tania Rahman" }],
    forkedFrom: null,
    forks: [
      {
        slug: "neon-workers-singapore-latency-benchmarks",
        title: "Singapore Latency Field Notes: Forking Rauf's Neon + Workers Guide",
        authorHandle: "rafiq",
        editionCount: 2,
        updatedAt: "2026-12-28T16:20:00.000Z",
      },
    ],
    revisions: [
      {
        id: "demo-rev-1-1",
        editionNumber: 1,
        title: "Field Notes: Running Neon Postgres Behind Cloudflare Workers",
        summary: "Why traditional TCP pools fail on V8 isolates and how stateless HTTP drivers keep cold starts predictable.",
        contentMd: `# Why Classic Postgres Pools Break at the Edge

Traditional Node.js apps open persistent TCP pools once at boot. Cloudflare Workers reuse short-lived V8 isolates across requests, which means hanging TCP sockets throw cryptic I/O ownership errors.

## Our First Setup

We switched to \`@neondatabase/serverless\` over HTTP and added \`nodejs_compat\` in \`wrangler.jsonc\`.

\`\`\`ts
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";

const sql = neon(process.env.DATABASE_URL!);
export const db = drizzle(sql);
\`\`\`

## What We Got Wrong Initially

We queried Neon directly on every blog page load without edge caching. That burned compute hours and exposed a 400ms wake-up penalty after five minutes of idle traffic.`,
        changeNote: "Initial edition",
        isMistakeCorrection: false,
        authorHandle: "bmrauf",
        authorName: "B M Rauf",
        contentSha256: "a1b2c3d4e5f67890",
        createdAt: "2026-12-18T09:00:00.000Z",
      },
      {
        id: "demo-rev-1-2",
        editionNumber: 2,
        title: "Field Notes: Running Neon Postgres Behind Cloudflare Workers",
        summary: "Why traditional TCP pools fail on V8 isolates, and how immutable editions let CDN caching absorb 95% of reads.",
        contentMd: `# Why Classic Postgres Pools Break at the Edge

Traditional Node.js apps open persistent TCP pools once at boot. Cloudflare Workers reuse short-lived V8 isolates across requests, which means hanging TCP sockets throw cryptic I/O ownership errors.

## Our Setup

We switched to \`@neondatabase/serverless\` over HTTP and enabled \`nodejs_compat\` in \`wrangler.jsonc\`.

\`\`\`ts
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";

export function getDb(url: string) {
  return drizzle(neon(url));
}
\`\`\`

## Immutable Caching Fix

Because published blog editions never mutate, we cache every edition URL aggressively at the edge and only revalidate the latest-edition pointer on publish.

> Rule of thumb: keep Neon asleep for 95% of anonymous reads.`,
        changeNote: "Replaced module-level singleton db export with request-scoped factory; added edge caching section",
        isMistakeCorrection: true,
        authorHandle: "bmrauf",
        authorName: "B M Rauf",
        contentSha256: "f9e8d7c6b5a43210",
        createdAt: "2026-12-23T14:30:00.000Z",
      },
      {
        id: "demo-rev-1-3",
        editionNumber: 3,
        title: "Field Notes: Running Neon Postgres Behind Cloudflare Workers",
        summary: "Stateless HTTP drivers, immutable CDN caching, and why region placement still matters in Singapore.",
        contentMd: `# Why Classic Postgres Pools Break at the Edge

Traditional Node.js apps open persistent TCP pools once at boot. Cloudflare Workers reuse short-lived V8 isolates across requests, which means hanging TCP sockets throw cryptic I/O ownership errors.

## Our Setup

We switched to \`@neondatabase/serverless\` over HTTP and enabled \`nodejs_compat\` in \`wrangler.jsonc\`.

\`\`\`ts
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";

export function getDb(url: string) {
  return drizzle(neon(url));
}
\`\`\`

## Immutable Caching Fix

Because published blog editions never mutate, we cache every edition URL aggressively at the edge and only revalidate the latest-edition pointer on publish.

## Region Placement Tip (via @tania patch)

Do not assume Hyperdrive automatically places compute beside your database. Pin Workers Placement to match your Neon region (\`ap-southeast-1\` Singapore for South Asia) when a write route executes multiple sequential queries.

> Rule of thumb: keep Neon asleep for 95% of anonymous reads, and keep compute close to Singapore for the other 5%.`,
        changeNote: "Accepted @tania's patch clarifying Workers Placement vs Hyperdrive for sequential queries",
        isMistakeCorrection: false,
        authorHandle: "bmrauf",
        authorName: "B M Rauf",
        contentSha256: "99aa88bb77cc66dd",
        createdAt: "2026-12-27T10:00:00.000Z",
        sourcePatchId: "demo-patch-1",
      },
    ],
    patches: [
      {
        id: "demo-patch-1",
        postId: "demo-post-1",
        baseRevisionId: "demo-rev-1-2",
        patchType: "addition",
        anchorBlockId: "b-5",
        originalExcerpt: "Because published blog editions never mutate, we cache every edition URL aggressively at the edge.",
        proposedExcerpt: "Do not assume Hyperdrive automatically places compute beside your database. Pin Workers Placement to match your Neon region (ap-southeast-1 Singapore for South Asia).",
        rationale: "Many readers mix up connection pooling with compute placement — calling this out prevents unnecessary RTT spikes on write routes.",
        status: "accepted",
        authorHandle: "tania",
        authorName: "Tania Rahman",
        reviewNote: "Great catch — merged into Edition 3!",
        createdAt: "2026-12-26T08:15:00.000Z",
      },
      {
        id: "demo-patch-2",
        postId: "demo-post-1",
        baseRevisionId: "demo-rev-1-3",
        patchType: "source",
        anchorBlockId: "b-3",
        originalExcerpt: "We switched to @neondatabase/serverless over HTTP and enabled nodejs_compat in wrangler.jsonc.",
        proposedExcerpt: "We switched to @neondatabase/serverless over HTTP (https://neon.com/docs/serverless/serverless-driver) and enabled nodejs_compat in wrangler.jsonc.",
        rationale: "Adding the direct Neon serverless driver docs link helps students new to Workers drivers.",
        status: "open",
        authorHandle: "farhan",
        authorName: "Farhan Karim",
        reviewNote: "",
        createdAt: "2026-12-28T19:45:00.000Z",
      },
    ],
    likeCount: 42,
    forkCount: 1,
    patchCount: 2,
    commentCount: 5,
    publishedAt: "2026-12-18T09:00:00.000Z",
    updatedAt: "2026-12-27T10:00:00.000Z",
    isDemo: true,
  },
  {
    id: "demo-post-2",
    slug: "neon-workers-singapore-latency-benchmarks",
    status: "published",
    authorHandle: "rafiq",
    authorName: "Rafiq Hasan",
    editionCount: 2,
    currentRevisionId: "demo-rev-2-2",
    tags: ["benchmarks", "dhaka", "postgres"],
    freshnessStack: ["Neon Singapore", "Cloudflare Workers"],
    lastVerifiedAt: "2026-12-28T16:20:00.000Z",
    writingTrail: { sessions: 3, minutes: 58, snapshots: 7 },
    coauthors: [],
    forkedFrom: {
      slug: "neon-postgres-cloudflare-workers-notes",
      title: "Field Notes: Running Neon Postgres Behind Cloudflare Workers",
      authorHandle: "bmrauf",
      editionNumber: 2,
    },
    forks: [],
    revisions: [
      {
        id: "demo-rev-2-1",
        editionNumber: 1,
        title: "Singapore Latency Field Notes: Forking Rauf's Neon + Workers Guide",
        summary: "Added real cold vs warm latency notes measured from Dhaka against Neon ap-southeast-1.",
        contentMd: `# Forked Take: Measuring Real Numbers From Dhaka

I forked Rauf's Edition 2 guide to share numbers from testing our university project against Neon Singapore.

## Observed Response Times

- Cold Neon wake-up (after 5+ min idle): ~410 ms
- Warm cached edition read (CDN hit): ~19 ms
- Warm DB write (insert + hash): ~140 ms

## Practical Advice

Always return immutable cache headers on historical editions so students opening lecture notes never trigger database wake-ups.`,
        changeNote: "Initial fork from @bmrauf's v2",
        isMistakeCorrection: false,
        authorHandle: "rafiq",
        authorName: "Rafiq Hasan",
        contentSha256: "1234abcd5678ef90",
        createdAt: "2026-12-25T11:00:00.000Z",
      },
      {
        id: "demo-rev-2-2",
        editionNumber: 2,
        title: "Singapore Latency Field Notes: Forking Rauf's Neon + Workers Guide",
        summary: "Added real cold vs warm latency notes measured from Dhaka plus a note on keyset pagination.",
        contentMd: `# Forked Take: Measuring Real Numbers From Dhaka

I forked Rauf's Edition 2 guide to share numbers from testing our university project against Neon Singapore.

## Observed Response Times

- Cold Neon wake-up (after 5+ min idle): ~410 ms
- Warm cached edition read (CDN hit): ~19 ms
- Warm DB write (insert + hash): ~140 ms

## Keyset Pagination Over OFFSET

When your feed crosses a few thousand posts, \`OFFSET 5000\` wastes compute hours scanning discarded rows. Use composite cursor indexes on \`(published_at DESC, id DESC)\` instead.

## Practical Advice

Always return immutable cache headers on historical editions so students opening lecture notes never trigger database wake-ups.`,
        changeNote: "Added keyset pagination recommendation to save Neon CU-hours",
        isMistakeCorrection: false,
        authorHandle: "rafiq",
        authorName: "Rafiq Hasan",
        contentSha256: "fedcba9876543210",
        createdAt: "2026-12-28T16:20:00.000Z",
      },
    ],
    patches: [],
    likeCount: 19,
    forkCount: 0,
    patchCount: 0,
    commentCount: 2,
    publishedAt: "2026-12-25T11:00:00.000Z",
    updatedAt: "2026-12-28T16:20:00.000Z",
    isDemo: true,
  },
  {
    id: "demo-post-3",
    slug: "why-separate-admin-subdomains-matter",
    status: "published",
    authorHandle: "bmrauf",
    authorName: "B M Rauf",
    editionCount: 1,
    currentRevisionId: "demo-rev-3-1",
    tags: ["security", "architecture", "nextjs"],
    freshnessStack: ["Next.js", "Zero Trust", "OWASP"],
    lastVerifiedAt: "2026-12-29T09:00:00.000Z",
    writingTrail: { sessions: 2, minutes: 41, snapshots: 6 },
    coauthors: [],
    forkedFrom: null,
    forks: [],
    revisions: [
      {
        id: "demo-rev-3-1",
        editionNumber: 1,
        title: "Why We Put Our Admin Dashboard on a Separate Origin",
        summary: "Three concrete security wins from splitting admin.branchink.bmrauf.me away from the public blog bundle.",
        contentMd: `# Stop Hiding /admin Inside Your Public Bundle

Putting \`/admin\` behind a single \`if (role === "admin")\` check inside a public web app shares client bundles, session cookies, and blast radius.

## What Separate Origins Give You

- **Host-only cookies:** Admin sessions never use a wildcard domain attribute and enforce \`SameSite=Strict\`.
- **Zero admin code leaked:** Public readers never download moderation tables or admin API routes.
- **Layered access control:** In production, Cloudflare Zero Trust Access blocks unauthorized requests before the Worker even wakes up.

> Security is easier to verify when trust boundaries match deployment boundaries.`,
        changeNote: "Initial edition",
        isMistakeCorrection: false,
        authorHandle: "bmrauf",
        authorName: "B M Rauf",
        contentSha256: "77889900aabbccdd",
        createdAt: "2026-12-29T09:00:00.000Z",
      },
    ],
    patches: [],
    likeCount: 28,
    forkCount: 0,
    patchCount: 0,
    commentCount: 3,
    publishedAt: "2026-12-29T09:00:00.000Z",
    updatedAt: "2026-12-29T09:00:00.000Z",
    isDemo: true,
  },
];

export function findDemoPostBySlug(slug: string): LivingPostDTO | undefined {
  return DEMO_POSTS.find((p) => p.slug === slug);
}
