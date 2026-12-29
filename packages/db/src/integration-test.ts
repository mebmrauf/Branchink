/**
 * Real database integration test for BranchInk against Neon PostgreSQL.
 * Creates temporary records with an isolated prefix and removes all of them in `finally`.
 * Run with: npm run test:db
 */
import assert from "node:assert/strict";
import { and, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import { neon } from "@neondatabase/serverless";
import {
  bookmarks,
  emailOutbox,
  follows,
  notifications,
  outdatedReports,
  postRevisions,
  posts,
  rateLimits,
  users,
} from "./schema.ts";

if (!process.env.DATABASE_URL && typeof process.loadEnvFile === "function") {
  try {
    process.loadEnvFile(new URL("../../../.env", import.meta.url));
  } catch {
    // Ignore when env is injected by CI.
  }
}

const url = process.env.DATABASE_URL?.trim();
if (!url) {
  console.log("SKIP test:db (DATABASE_URL not configured)");
  process.exit(0);
}

const db = drizzle(neon(url));
const runId = `it-${crypto.randomUUID().slice(0, 8)}`;
const u1 = `${runId}-u1`;
const u2 = `${runId}-u2`;
const p1 = `${runId}-p1`;
const r1 = `${runId}-r1`;
const n1 = `${runId}-n1`;
const e1 = `${runId}-e1`;
const rlKey = `${runId}-rl`;

try {
  // 1. Insert 2 test users
  await db.insert(users).values([
    { id: u1, handle: `${runId}a`, name: "Test Author", email: `${runId}-a@example.test`, emailVerified: true },
    { id: u2, handle: `${runId}b`, name: "Test Reader", email: `${runId}-b@example.test`, emailVerified: true },
  ]);

  // 2. Atomic post + revision batch
  await db.batch([
    db.insert(posts).values({
      id: p1,
      authorId: u1,
      slug: `${runId}-post`,
      status: "published",
      currentRevisionId: r1,
      editionCount: 1,
      rootPostId: p1,
    }),
    db.insert(postRevisions).values({
      id: r1,
      postId: p1,
      editionNumber: 1,
      authorId: u1,
      title: "Integration Test Post",
      summary: "Verifies bookmarks, follows, notifications, outdated flags, outbox, and rate limits.",
      contentMd: "Hello integration test.",
      renderedHtml: "<p>Hello integration test.</p>",
      contentSha256: "0000000000000000",
    }),
  ]);

  // 3. Bookmark toggle
  await db.insert(bookmarks).values({ userId: u2, postId: p1 });
  const bmRows = await db.select().from(bookmarks).where(and(eq(bookmarks.userId, u2), eq(bookmarks.postId, p1)));
  assert.equal(bmRows.length, 1, "bookmark should exist");

  // 4. Follow toggle
  await db.insert(follows).values({ followerId: u2, followingId: u1 });
  const fRows = await db.select().from(follows).where(and(eq(follows.followerId, u2), eq(follows.followingId, u1)));
  assert.equal(fRows.length, 1, "follow should exist");

  // 5. Notification insert & read
  await db.insert(notifications).values({
    id: n1,
    userId: u1,
    actorId: u2,
    type: "follow",
    entitySlug: null,
    message: "Integration test follow",
  });
  const nRows = await db.select().from(notifications).where(eq(notifications.id, n1));
  assert.equal(nRows.length, 1, "notification should exist");

  // 6. Outdated flag + atomic counter
  await db.batch([
    db.insert(outdatedReports).values({ userId: u2, revisionId: r1, postId: p1 }),
    db.update(posts).set({ outdatedCount: sql`${posts.outdatedCount} + 1` }).where(eq(posts.id, p1)),
  ]);
  const [flaggedPost] = await db.select({ outdatedCount: posts.outdatedCount }).from(posts).where(eq(posts.id, p1));
  assert.equal(flaggedPost?.outdatedCount, 1, "outdatedCount should increment atomically");

  // 7. Email outbox insert & read
  await db.insert(emailOutbox).values({
    id: e1,
    kind: "verify_email",
    recipient: `${runId}-a@example.test`,
    subject: "Test",
    html: "<p>Test</p>",
    status: "pending",
  });
  const [outboxRow] = await db.select().from(emailOutbox).where(eq(emailOutbox.id, e1));
  assert.equal(outboxRow?.status, "pending", "outbox row should persist");

  // 8. Atomic rate_limits upsert
  const nextReset = new Date(Date.now() + 60_000);
  await db
    .insert(rateLimits)
    .values({ key: rlKey, count: 1, resetAt: nextReset })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: { count: sql`${rateLimits.count} + 1` },
    });
  const [rl2] = await db
    .insert(rateLimits)
    .values({ key: rlKey, count: 1, resetAt: nextReset })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: { count: sql`${rateLimits.count} + 1` },
    })
    .returning({ count: rateLimits.count });
  assert.equal(rl2?.count, 2, "rate_limits upsert should increment atomically");

  console.log("PASS test:db (bookmarks, follows, notifications, outdated_reports, outbox, rate_limits, db.batch)");
} finally {
  // Always clean up all temporary test rows.
  await db.delete(emailOutbox).where(eq(emailOutbox.id, e1)).catch(() => {});
  await db.delete(rateLimits).where(eq(rateLimits.key, rlKey)).catch(() => {});
  await db.delete(users).where(eq(users.id, u2)).catch(() => {});
  await db.delete(users).where(eq(users.id, u1)).catch(() => {});
}
