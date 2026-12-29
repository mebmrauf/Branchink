/**
 * Idempotent realistic seed script for Branchink (Neon PostgreSQL).
 * Populates 6 authentic author personas, 8 living posts across 11 tags
 * (demonstrating the bounded top-8 topic bar), multi-edition revisions,
 * community patches, co-author credits, forks with lineage, threaded comments,
 * a sample moderation report, and audit log events.
 *
 * Run with: npm run db:seed
 */
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { randomTokenHex, sha256Hex } from "../../core/src/crypto.ts";
import { renderSafeMarkdownHtml } from "../../core/src/markdown.ts";
import * as schema from "./schema.ts";

const {
  auditLogs,
  comments,
  patches,
  postCoauthors,
  postRevisions,
  posts,
  postTags,
  reports,
  tags,
  users,
} = schema;

for (const envPath of [resolve(process.cwd(), "../../.env"), resolve(process.cwd(), ".env")]) {
  if (!process.env.DATABASE_URL && existsSync(envPath)) {
    process.loadEnvFile(envPath);
  }
}

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 86_400_000);
}

const SEED_USERS = [
  {
    id: "seed-user-bmrauf",
    handle: "bmrauf",
    name: "B M Rauf",
    email: "rauf@branchink-seed.local",
    bio: "CS graduate and full-stack builder in Dhaka. Writing living field notes on Postgres, Cloudflare Workers, and web security.",
    role: "author" as const,
    trustTier: "trusted" as const,
  },
  {
    id: "seed-user-tania",
    handle: "tania",
    name: "Tania Rahman",
    email: "tania@branchink-seed.local",
    bio: "Backend engineer focused on distributed databases, caching strategies, and edge latency.",
    role: "author" as const,
    trustTier: "trusted" as const,
  },
  {
    id: "seed-user-rafiq",
    handle: "rafiq",
    name: "Rafiq Hasan",
    email: "rafiq@branchink-seed.local",
    bio: "Final-year CSE student benchmarking serverless stacks for university club projects.",
    role: "author" as const,
    trustTier: "member" as const,
  },
  {
    id: "seed-user-farhan",
    handle: "farhan",
    name: "Farhan Karim",
    email: "farhan@branchink-seed.local",
    bio: "Security-minded TypeScript developer obsessed with OWASP defaults and simple tooling.",
    role: "author" as const,
    trustTier: "member" as const,
  },
  {
    id: "seed-user-anika",
    handle: "anika",
    name: "Anika Chowdhury",
    email: "anika@branchink-seed.local",
    bio: "Product designer and frontend engineer exploring calm editorial interfaces on the web.",
    role: "author" as const,
    trustTier: "trusted" as const,
  },
  {
    id: "seed-user-sajib",
    handle: "sajib",
    name: "Sajib Ahmed",
    email: "sajib@branchink-seed.local",
    bio: "DevOps hobbyist documenting CI pipelines, DNS, and zero-budget production setups.",
    role: "author" as const,
    trustTier: "member" as const,
  },
];

const SEED_TAGS = [
  "postgres",
  "cloudflare",
  "nextjs",
  "security",
  "benchmarks",
  "typescript",
  "ui-design",
  "devops",
  "students",
  "databases",
  "webperf",
];

async function makeRev(opts: {
  id: string;
  postId: string;
  editionNumber: number;
  authorId: string;
  title: string;
  summary: string;
  contentMd: string;
  changeNote: string;
  isMistakeCorrection?: boolean;
  sourcePatchId?: string | null;
  createdAt: Date;
}) {
  return {
    id: opts.id,
    postId: opts.postId,
    editionNumber: opts.editionNumber,
    authorId: opts.authorId,
    sourcePatchId: opts.sourcePatchId ?? null,
    title: opts.title,
    summary: opts.summary,
    contentMd: opts.contentMd,
    renderedHtml: renderSafeMarkdownHtml(opts.contentMd),
    contentSha256: (await sha256Hex(opts.contentMd)).slice(0, 16),
    changeNote: opts.changeNote,
    isMistakeCorrection: opts.isMistakeCorrection ?? false,
    createdAt: opts.createdAt,
  };
}

async function seed() {
  if (!process.env.DATABASE_URL?.startsWith("postgres")) {
    throw new Error("DATABASE_URL is not configured in .env.");
  }

  const db = drizzle(neon(process.env.DATABASE_URL), { schema });

  // 1. Seed users (random unguessable password hashes so nobody can log into demo accounts).
  for (const u of SEED_USERS) {
    await db
      .insert(users)
      .values({
        ...u,
        emailVerified: true,
        passwordHash: `seed-locked$${randomTokenHex(16)}`,
        status: "active",
      })
      .onConflictDoNothing();
  }

  // 2. Seed tags (11 tags to prove landing page caps at top 8).
  const tagMap = new Map<string, string>();
  for (const name of SEED_TAGS) {
    const id = `seed-tag-${name}`;
    tagMap.set(name, id);
    await db.insert(tags).values({ id, name }).onConflictDoNothing();
  }

  // 3. Seed Living Posts + Editions.
  const postDefs = [
    {
      id: "seed-post-neon-workers",
      slug: "neon-postgres-cloudflare-workers-notes",
      authorId: "seed-user-bmrauf",
      rootPostId: "seed-post-neon-workers",
      forkedFromPostId: null,
      forkedFromRevisionId: null,
      freshnessStack: ["Next.js 16", "Neon Postgres", "Cloudflare Workers"],
      tags: ["postgres", "cloudflare", "nextjs", "databases"],
      writingSessions: 4,
      writingMinutes: 94,
      snapshotCount: 12,
      likeCount: 42,
      forkCount: 1,
      patchCount: 2,
      commentCount: 3,
      publishedAt: daysAgo(12),
      updatedAt: daysAgo(2),
      revisions: [
        {
          id: "seed-rev-nw-1",
          editionNumber: 1,
          authorId: "seed-user-bmrauf",
          title: "Field Notes: Running Neon Postgres Behind Cloudflare Workers",
          summary: "Why classic TCP pools fail on V8 isolates and how stateless HTTP drivers keep cold starts predictable.",
          contentMd: `# Why Classic Postgres Pools Break at the Edge\n\nTraditional Node.js apps open persistent TCP pools once at boot. Cloudflare Workers reuse short-lived V8 isolates across requests, so hanging TCP sockets throw I/O ownership errors.\n\n## Our First Setup\n\nWe switched to \`@neondatabase/serverless\` over HTTP and added \`nodejs_compat\` in \`wrangler.jsonc\`.\n\n\`\`\`ts\nimport { neon } from "@neondatabase/serverless";\nimport { drizzle } from "drizzle-orm/neon-http";\n\nconst sql = neon(process.env.DATABASE_URL!);\nexport const db = drizzle(sql);\n\`\`\`\n\n## What Went Wrong First\n\nQuerying Neon on every anonymous page load burned compute hours and exposed a 400ms wake-up delay after idle periods.`,
          changeNote: "Initial edition",
          isMistakeCorrection: false,
          createdAt: daysAgo(12),
        },
        {
          id: "seed-rev-nw-2",
          editionNumber: 2,
          authorId: "seed-user-bmrauf",
          title: "Field Notes: Running Neon Postgres Behind Cloudflare Workers",
          summary: "Request-scoped Neon factories and immutable CDN caching so 95% of reads skip the database.",
          contentMd: `# Why Classic Postgres Pools Break at the Edge\n\nTraditional Node.js apps open persistent TCP pools once at boot. Cloudflare Workers reuse short-lived V8 isolates across requests, so hanging TCP sockets throw I/O ownership errors.\n\n## Request-Scoped Factory\n\nWe replaced the module-level singleton with a clean request-scoped helper.\n\n\`\`\`ts\nimport { neon } from "@neondatabase/serverless";\nimport { drizzle } from "drizzle-orm/neon-http";\n\nexport function getDb(url: string) {\n  return drizzle(neon(url));\n}\n\`\`\`\n\n## Immutable Caching Fix\n\nBecause historical editions never mutate, every edition URL carries long CDN cache headers.\n\n> Rule of thumb: keep Neon asleep for 95% of anonymous reads.`,
          changeNote: "Replaced module-level singleton db export with request-scoped factory and added edge caching guidance",
          isMistakeCorrection: true,
          createdAt: daysAgo(7),
        },
        {
          id: "seed-rev-nw-3",
          editionNumber: 3,
          authorId: "seed-user-bmrauf",
          title: "Field Notes: Running Neon Postgres Behind Cloudflare Workers",
          summary: "Stateless HTTP drivers, immutable CDN caching, and why explicit Singapore region placement matters.",
          contentMd: `# Why Classic Postgres Pools Break at the Edge\n\nTraditional Node.js apps open persistent TCP pools once at boot. Cloudflare Workers reuse short-lived V8 isolates across requests, so hanging TCP sockets throw I/O ownership errors.\n\n## Request-Scoped Factory\n\nWe replaced the module-level singleton with a clean request-scoped helper.\n\n\`\`\`ts\nimport { neon } from "@neondatabase/serverless";\nimport { drizzle } from "drizzle-orm/neon-http";\n\nexport function getDb(url: string) {\n  return drizzle(neon(url));\n}\n\`\`\`\n\n## Immutable Caching Fix\n\nBecause historical editions never mutate, every edition URL carries long CDN cache headers.\n\n## Region Placement Tip (via @tania)\n\nDo not assume Hyperdrive automatically moves compute next to your database. Set \`placement.region: "aws:ap-southeast-1"\` in \`wrangler.jsonc\` when routes run multiple sequential queries against Neon Singapore.\n\n> Rule of thumb: keep Neon asleep for 95% of anonymous reads, and keep compute near Singapore for the other 5%.`,
          changeNote: "Merged @tania's patch clarifying Workers Placement vs Hyperdrive",
          isMistakeCorrection: false,
          sourcePatchId: "seed-patch-placement",
          createdAt: daysAgo(2),
        },
      ],
    },
    {
      id: "seed-post-dhaka-latency",
      slug: "singapore-latency-benchmarks-from-dhaka",
      authorId: "seed-user-rafiq",
      rootPostId: "seed-post-neon-workers",
      forkedFromPostId: "seed-post-neon-workers",
      forkedFromRevisionId: "seed-rev-nw-2",
      freshnessStack: ["Neon Singapore", "Cloudflare Workers"],
      tags: ["benchmarks", "postgres", "cloudflare", "webperf"],
      writingSessions: 3,
      writingMinutes: 58,
      snapshotCount: 7,
      likeCount: 24,
      forkCount: 0,
      patchCount: 1,
      commentCount: 2,
      publishedAt: daysAgo(6),
      updatedAt: daysAgo(1),
      revisions: [
        {
          id: "seed-rev-dl-1",
          editionNumber: 1,
          authorId: "seed-user-rafiq",
          title: "Singapore Latency Notes: Forking Rauf's Neon + Workers Guide",
          summary: "Real cold vs warm response times measured from Dhaka against Neon ap-southeast-1.",
          contentMd: `# Forked Take: Real Numbers From Dhaka\n\nI forked Edition v2 to publish measurements from our university club web app.\n\n## Observed Response Times\n\n- Cold Neon wake-up (after 5+ min idle): ~410 ms\n- Warm cached edition read (CDN hit): ~19 ms\n- Warm DB write (insert + hash): ~140 ms\n\nAlways cache immutable editions so students opening study guides never wake the database unnecessarily.`,
          changeNote: "Initial fork from @bmrauf's v2",
          isMistakeCorrection: false,
          createdAt: daysAgo(6),
        },
        {
          id: "seed-rev-dl-2",
          editionNumber: 2,
          authorId: "seed-user-rafiq",
          title: "Singapore Latency Notes: Forking Rauf's Neon + Workers Guide",
          summary: "Real cold vs warm timings from Dhaka plus why keyset pagination saves Neon CU-hours.",
          contentMd: `# Forked Take: Real Numbers From Dhaka\n\nI forked Edition v2 to publish measurements from our university club web app.\n\n## Observed Response Times\n\n- Cold Neon wake-up (after 5+ min idle): ~410 ms\n- Warm cached edition read (CDN hit): ~19 ms\n- Warm DB write (insert + hash): ~140 ms\n\n## Keyset Pagination Over OFFSET\n\nOnce feeds grow past a few thousand rows, \`OFFSET 5000\` wastes compute scanning discarded entries. Index \`(published_at DESC, id DESC)\` and pass a cursor instead.`,
          changeNote: "Added keyset pagination recommendation to preserve free-tier CU-hours",
          isMistakeCorrection: false,
          createdAt: daysAgo(1),
        },
      ],
    },
    {
      id: "seed-post-admin-isolation",
      slug: "why-we-put-admin-on-a-separate-origin",
      authorId: "seed-user-farhan",
      rootPostId: "seed-post-admin-isolation",
      forkedFromPostId: null,
      forkedFromRevisionId: null,
      freshnessStack: ["Next.js 16", "Zero Trust", "OWASP"],
      tags: ["security", "nextjs", "cloudflare"],
      writingSessions: 2,
      writingMinutes: 46,
      snapshotCount: 8,
      likeCount: 31,
      forkCount: 0,
      patchCount: 1,
      commentCount: 2,
      publishedAt: daysAgo(9),
      updatedAt: daysAgo(4),
      revisions: [
        {
          id: "seed-rev-ai-1",
          editionNumber: 1,
          authorId: "seed-user-farhan",
          title: "Why Your Admin Dashboard Belongs on Its Own Origin",
          summary: "Three concrete security wins from separating admin.domain.com from the public blog bundle.",
          contentMd: `# Stop Hiding /admin Inside Your Public Bundle\n\nPutting \`/admin\` behind a single \`if (role === "admin")\` branch shares client JS bundles, session cookies, and blast radius.\n\n## Three Wins From Separate Origins\n\n- **Host-only cookies:** Admin sessions omit the wildcard domain attribute and enforce \`SameSite=Strict\`.\n- **Zero leaked admin code:** Readers never download moderation endpoints or admin UI.\n- **Zero Trust gate:** Cloudflare Access blocks unapproved requests before the Worker wakes up.\n\n> Trust boundaries are easiest to audit when they match deployment boundaries.`,
          changeNote: "Initial edition",
          isMistakeCorrection: false,
          createdAt: daysAgo(9),
        },
        {
          id: "seed-rev-ai-2",
          editionNumber: 2,
          authorId: "seed-user-farhan",
          title: "Why Your Admin Dashboard Belongs on Its Own Origin",
          summary: "Host-only cookies, stripped dev env vars, and append-only audit logs for moderation.",
          contentMd: `# Stop Hiding /admin Inside Your Public Bundle\n\nPutting \`/admin\` behind a single \`if (role === "admin")\` branch shares client JS bundles, session cookies, and blast radius.\n\n## Three Wins From Separate Origins\n\n- **Host-only cookies:** Admin sessions omit the wildcard domain attribute and enforce \`SameSite=Strict\`.\n- **Zero leaked admin code:** Readers never download moderation endpoints or admin UI.\n- **Zero Trust gate:** Cloudflare Access blocks unapproved requests before the Worker wakes up.\n\n## Dev Parity Matters Too\n\nEven in local development, strip \`ADMIN_*\` secrets before spawning the public dev server so accidental leakage is impossible.\n\n> Trust boundaries are easiest to audit when they match deployment boundaries.`,
          changeNote: "Added note on stripping ADMIN_* variables from the public local dev process",
          isMistakeCorrection: false,
          createdAt: daysAgo(4),
        },
      ],
    },
    {
      id: "seed-post-calm-ui",
      slug: "designing-editorial-ui-without-ai-gradients",
      authorId: "seed-user-anika",
      rootPostId: "seed-post-calm-ui",
      forkedFromPostId: null,
      forkedFromRevisionId: null,
      freshnessStack: ["Tailwind v4", "Next.js 16"],
      tags: ["ui-design", "nextjs", "webperf"],
      writingSessions: 3,
      writingMinutes: 72,
      snapshotCount: 9,
      likeCount: 37,
      forkCount: 0,
      patchCount: 0,
      commentCount: 1,
      publishedAt: daysAgo(8),
      updatedAt: daysAgo(8),
      revisions: [
        {
          id: "seed-rev-cu-1",
          editionNumber: 1,
          authorId: "seed-user-anika",
          title: "Designing Reading Interfaces Without Generic AI Gradients",
          summary: "How 60-30-10 color balance, archival paper contrast, and 1px rules improve long-form reading.",
          contentMd: `# Readers Remember Restraint\n\nMost generated dashboards look identical: glowing purple hero cards, oversized drop shadows, and low-contrast muted text.\n\n## Our 60-30-10 Split\n\n- **60% archival paper** (\`#F7F5F0\`) eases eye strain during long reads.\n- **30% crisp rules and carbon ink** (\`#E4E0D8\` and \`#14181C\`) carry structure.\n- **10% spruce pine** (\`#134E4A\`) highlights real decisions and active editions.\n\nGood typography ages far better than trendy glassmorphism.`,
          changeNote: "Initial edition",
          isMistakeCorrection: false,
          createdAt: daysAgo(8),
        },
      ],
    },
    {
      id: "seed-post-cloudinary-cleanup",
      slug: "safe-cloudinary-signed-uploads-without-sdk",
      authorId: "seed-user-tania",
      rootPostId: "seed-post-cloudinary-cleanup",
      forkedFromPostId: null,
      forkedFromRevisionId: null,
      freshnessStack: ["Web Crypto", "Cloudinary"],
      tags: ["security", "typescript", "webperf"],
      writingSessions: 2,
      writingMinutes: 51,
      snapshotCount: 6,
      likeCount: 18,
      forkCount: 0,
      patchCount: 0,
      commentCount: 1,
      publishedAt: daysAgo(5),
      updatedAt: daysAgo(5),
      revisions: [
        {
          id: "seed-rev-cc-1",
          editionNumber: 1,
          authorId: "seed-user-tania",
          title: "Zero-Dependency Signed Cloudinary Uploads With Web Crypto",
          summary: "Signing direct browser uploads using SHA-1 in Workers while deleting stale assets only after DB save.",
          contentMd: `# Skip Heavy Upload SDKs at the Edge\n\nYou rarely need a full Node SDK just to sign a Cloudinary upload.\n\n## Three Safety Rules\n\n- Lock \`folder\` on the server so clients cannot overwrite sibling directories.\n- Allowlist raster formats (\`jpg, png, webp, gif\`) and exclude SVG to block stored XSS.\n- Delete the previous image **only after** the database update commits the new URL.`,
          changeNote: "Initial edition",
          isMistakeCorrection: false,
          createdAt: daysAgo(5),
        },
      ],
    },
    {
      id: "seed-post-student-portfolio",
      slug: "why-plain-crud-blogs-no-longer-stand-out",
      authorId: "seed-user-bmrauf",
      rootPostId: "seed-post-student-portfolio",
      forkedFromPostId: null,
      forkedFromRevisionId: null,
      freshnessStack: ["TypeScript", "PostgreSQL"],
      tags: ["students", "typescript", "postgres"],
      writingSessions: 2,
      writingMinutes: 39,
      snapshotCount: 5,
      likeCount: 29,
      forkCount: 0,
      patchCount: 0,
      commentCount: 1,
      publishedAt: daysAgo(10),
      updatedAt: daysAgo(10),
      revisions: [
        {
          id: "seed-rev-sp-1",
          editionNumber: 1,
          authorId: "seed-user-bmrauf",
          title: "Why Students Should Build Systems Instead of Plain CRUD Blogs",
          summary: "Adding revision diffs, patch proposals, and strict security boundaries turns a classic project into something memorable.",
          contentMd: `# Move Beyond Create, Read, Update, Delete\n\nEvery recruiter has seen fifty clones of a basic blog app.\n\n## Features That Signal Real Engineering\n\n- Immutable revision history with content hashes.\n- Conflict-aware inline patch proposals.\n- Clean separation between public traffic and moderation tools.`,
          changeNote: "Initial edition",
          isMistakeCorrection: false,
          createdAt: daysAgo(10),
        },
      ],
    },
    {
      id: "seed-post-gh-protection",
      slug: "branch-protection-and-ci-for-solo-developers",
      authorId: "seed-user-sajib",
      rootPostId: "seed-post-gh-protection",
      forkedFromPostId: null,
      forkedFromRevisionId: null,
      freshnessStack: ["GitHub Actions", "gitleaks"],
      tags: ["devops", "security", "students"],
      writingSessions: 1,
      writingMinutes: 33,
      snapshotCount: 4,
      likeCount: 15,
      forkCount: 0,
      patchCount: 0,
      commentCount: 0,
      publishedAt: daysAgo(3),
      updatedAt: daysAgo(3),
      revisions: [
        {
          id: "seed-rev-gp-1",
          editionNumber: 1,
          authorId: "seed-user-sajib",
          title: "Simple Branch Protection & CI Hygiene for Solo Projects",
          summary: "Using PR-only main, linear squash history, auto-deleted branches, and gitleaks without slowing yourself down.",
          contentMd: `# Protect Main Even When Working Alone\n\nSetting \`required_approving_review_count: 0\` keeps solo velocity fast while still forcing every change through CI checks and a clean pull request.\n\n## Recommended Defaults\n\n- Enable \`delete_branch_on_merge\` so stale branches disappear automatically.\n- Grant \`pull-requests: read\` to secret-scanning workflows.\n- Keep linear history with squash merges.`,
          changeNote: "Initial edition",
          isMistakeCorrection: false,
          createdAt: daysAgo(3),
        },
      ],
    },
    {
      id: "seed-post-keyset-cursor",
      slug: "keyset-pagination-vs-offset-in-postgres",
      authorId: "seed-user-tania",
      rootPostId: "seed-post-keyset-cursor",
      forkedFromPostId: null,
      forkedFromRevisionId: null,
      freshnessStack: ["PostgreSQL 17", "Drizzle ORM"],
      tags: ["postgres", "databases", "benchmarks", "typescript"],
      writingSessions: 3,
      writingMinutes: 64,
      snapshotCount: 7,
      likeCount: 22,
      forkCount: 0,
      patchCount: 0,
      commentCount: 0,
      publishedAt: daysAgo(4),
      updatedAt: daysAgo(4),
      revisions: [
        {
          id: "seed-rev-kc-1",
          editionNumber: 1,
          authorId: "seed-user-tania",
          title: "Keyset Pagination vs OFFSET on Serverless PostgreSQL",
          summary: "How composite cursor indexes stop deep-page scans from burning serverless compute quotas.",
          contentMd: `# Why OFFSET Hurts Serverless Databases\n\n\`OFFSET 10000\` still reads and discards ten thousand rows before returning page results.\n\n\`\`\`sql\nCREATE INDEX idx_posts_feed\n  ON posts (published_at DESC, id DESC)\n  WHERE status = 'published';\n\`\`\`\n\nPass the last row's \`(published_at, id)\` tuple as the next cursor and response time stays flat as your table grows.`,
          changeNote: "Initial edition",
          isMistakeCorrection: false,
          createdAt: daysAgo(4),
        },
      ],
    },
  ];

  for (const p of postDefs) {
    const latestRev = p.revisions.at(-1)!;
    await db
      .insert(posts)
      .values({
        id: p.id,
        authorId: p.authorId,
        slug: p.slug,
        status: "published",
        currentRevisionId: latestRev.id,
        editionCount: p.revisions.length,
        forkedFromPostId: p.forkedFromPostId,
        forkedFromRevisionId: p.forkedFromRevisionId,
        rootPostId: p.rootPostId,
        freshnessStack: p.freshnessStack,
        lastVerifiedAt: p.updatedAt,
        writingSessions: p.writingSessions,
        writingMinutes: p.writingMinutes,
        snapshotCount: p.snapshotCount,
        likeCount: p.likeCount,
        forkCount: p.forkCount,
        patchCount: p.patchCount,
        commentCount: p.commentCount,
        publishedAt: p.publishedAt,
        createdAt: p.publishedAt,
        updatedAt: p.updatedAt,
      })
      .onConflictDoNothing();

    for (const r of p.revisions) {
      const built = await makeRev({ ...r, postId: p.id });
      await db.insert(postRevisions).values(built).onConflictDoNothing();
    }

    for (const tagName of p.tags) {
      const tagId = tagMap.get(tagName);
      if (tagId) {
        await db.insert(postTags).values({ postId: p.id, tagId }).onConflictDoNothing();
      }
    }
  }

  // 4. Community Patches & Co-author Credits.
  const seedPatches = [
    {
      id: "seed-patch-placement",
      postId: "seed-post-neon-workers",
      baseRevisionId: "seed-rev-nw-2",
      authorId: "seed-user-tania",
      patchType: "addition" as const,
      anchorBlockId: "b-5",
      originalExcerpt: "Because historical editions never mutate, every edition URL carries long CDN cache headers.",
      proposedExcerpt: "Do not assume Hyperdrive automatically moves compute next to your database. Set placement.region to aws:ap-southeast-1 for Neon Singapore.",
      rationale: "Many builders confuse pooling with compute placement. Highlighting this avoids extra round-trips on writes.",
      status: "accepted" as const,
      reviewedBy: "seed-user-bmrauf",
      reviewNote: "Great clarification. Merged into Edition v3.",
      resultingRevisionId: "seed-rev-nw-3",
      createdAt: daysAgo(3),
    },
    {
      id: "seed-patch-docs-link",
      postId: "seed-post-neon-workers",
      baseRevisionId: "seed-rev-nw-3",
      authorId: "seed-user-farhan",
      patchType: "source" as const,
      anchorBlockId: "b-3",
      originalExcerpt: "We replaced the module-level singleton with a clean request-scoped helper.",
      proposedExcerpt: "We replaced the module-level singleton with a request-scoped helper following Neon serverless driver guidance (https://neon.com/docs/serverless/serverless-driver).",
      rationale: "Adds a direct reference link for students seeing Neon's HTTP driver for the first time.",
      status: "open" as const,
      reviewedBy: null,
      reviewNote: "",
      resultingRevisionId: null,
      createdAt: daysAgo(1),
    },
    {
      id: "seed-patch-dhaka-note",
      postId: "seed-post-dhaka-latency",
      baseRevisionId: "seed-rev-dl-2",
      authorId: "seed-user-anika",
      patchType: "update" as const,
      anchorBlockId: "b-2",
      originalExcerpt: "Always cache immutable editions so students opening study guides never wake the database unnecessarily.",
      proposedExcerpt: "Add stale-while-revalidate headers on the latest-edition pointer too so traffic spikes feel instant.",
      rationale: "Readers hit the latest-edition pointer most often during exam week.",
      status: "open" as const,
      reviewedBy: null,
      reviewNote: "",
      resultingRevisionId: null,
      createdAt: daysAgo(1),
    },
    {
      id: "seed-patch-admin-note",
      postId: "seed-post-admin-isolation",
      baseRevisionId: "seed-rev-ai-1",
      authorId: "seed-user-sajib",
      patchType: "addition" as const,
      anchorBlockId: "b-3",
      originalExcerpt: "Cloudflare Access blocks unapproved requests before the Worker wakes up.",
      proposedExcerpt: "Pair Cloudflare Zero Trust Access (free up to 50 users) with host-only SameSite=Strict session cookies.",
      rationale: "Worth calling out the free tier cap for student teams.",
      status: "open" as const,
      reviewedBy: null,
      reviewNote: "",
      resultingRevisionId: null,
      createdAt: daysAgo(2),
    },
  ];

  for (const pt of seedPatches) {
    await db.insert(patches).values(pt).onConflictDoNothing();
  }

  await db
    .insert(postCoauthors)
    .values({
      postId: "seed-post-neon-workers",
      userId: "seed-user-tania",
      patchId: "seed-patch-placement",
      creditedAt: daysAgo(2),
    })
    .onConflictDoNothing();

  // 5. Realistic Threaded Comments.
  const seedComments = [
    {
      id: "seed-cmt-1",
      postId: "seed-post-neon-workers",
      authorId: "seed-user-sajib",
      parentCommentId: null,
      depth: 0,
      replyType: "question" as const,
      bodyMd: "Does the HTTP driver handle Drizzle transactions cleanly, or should multi-statement accepts stay sequential?",
      createdAt: daysAgo(2),
    },
    {
      id: "seed-cmt-2",
      postId: "seed-post-neon-workers",
      authorId: "seed-user-tania",
      parentCommentId: "seed-cmt-1",
      depth: 1,
      replyType: "experience" as const,
      bodyMd: "For single round-trip batching, neon-http supports db.batch([...]). For interactive transactions, switch to the WebSocket driver.",
      createdAt: daysAgo(1),
    },
    {
      id: "seed-cmt-3",
      postId: "seed-post-neon-workers",
      authorId: "seed-user-bmrauf",
      parentCommentId: "seed-cmt-2",
      depth: 2,
      replyType: "general" as const,
      bodyMd: "Good point. I will fold a short db.batch() note into Edition v4.",
      createdAt: daysAgo(1),
    },
    {
      id: "seed-cmt-4",
      postId: "seed-post-dhaka-latency",
      authorId: "seed-user-bmrauf",
      parentCommentId: null,
      depth: 0,
      replyType: "experience" as const,
      bodyMd: "Seeing almost identical 19-24ms CDN hits from Dhaka once Cache-Control headers are set properly.",
      createdAt: daysAgo(1),
    },
    {
      id: "seed-cmt-5",
      postId: "seed-post-admin-isolation",
      authorId: "seed-user-anika",
      parentCommentId: null,
      depth: 0,
      replyType: "counterpoint" as const,
      bodyMd: "Separate origins are great for security, just remember to give them clearly different visual themes so admins never mix up tabs.",
      createdAt: daysAgo(3),
    },
    {
      id: "seed-cmt-6",
      postId: "seed-post-calm-ui",
      authorId: "seed-user-rafiq",
      parentCommentId: null,
      depth: 0,
      replyType: "general" as const,
      bodyMd: "The warm paper background makes reading code write-ups at night way easier.",
      createdAt: daysAgo(5),
    },
  ];

  for (const c of seedComments) {
    await db.insert(comments).values({ ...c, status: "visible" }).onConflictDoNothing();
  }

  // 6. Sample moderation report + audit log so Admin Console is testable right away.
  await db
    .insert(reports)
    .values({
      id: "seed-report-1",
      reporterId: "seed-user-farhan",
      targetType: "post",
      targetId: "seed-post-dhaka-latency",
      reason: "Please verify benchmark dates and add ISP context for reproducibility.",
      details: "Sample open report seeded to test Admin moderation actions.",
      status: "open",
      createdAt: daysAgo(1),
    })
    .onConflictDoNothing();

  await db
    .insert(auditLogs)
    .values({
      id: "seed-audit-1",
      actorId: "system",
      actorEmail: "system@branchink.local",
      surface: "system",
      action: "seed.completed",
      targetType: "database",
      targetId: "neon-singapore",
      reason: "Seeded realistic sample users, living posts, patches, forks, and comments.",
      ipHash: "0000000000000000",
      createdAt: daysAgo(0),
    })
    .onConflictDoNothing();

  console.log("Seed complete: 6 users, 11 tags, 8 living posts, 12 editions, 4 patches, 6 comments, 1 open report.");
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
