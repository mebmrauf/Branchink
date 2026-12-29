import { desc, eq, inArray } from "drizzle-orm";
import type { LivingPostDTO, PatchDTO, PostRevisionDTO } from "@branchink/core";
import {
  DEMO_POSTS,
  findDemoPostBySlug,
  getDb,
  isDatabaseConfigured,
  patches,
  postCoauthors,
  postRevisions,
  posts,
  postTags,
  tags,
  users,
} from "@branchink/db";

/**
 * Loads the public living-posts feed.
 * Gracefully falls back to clearly marked read-only demo posts when DATABASE_URL is unset.
 */
export async function listLivingPosts(): Promise<{ posts: LivingPostDTO[]; mode: "neon" | "demo" }> {
  if (!isDatabaseConfigured()) {
    return { posts: DEMO_POSTS, mode: "demo" };
  }

  const db = getDb();
  const rows = await db
    .select({
      post: posts,
      authorHandle: users.handle,
      authorName: users.name,
    })
    .from(posts)
    .innerJoin(users, eq(posts.authorId, users.id))
    .where(eq(posts.status, "published"))
    .orderBy(desc(posts.publishedAt), desc(posts.id))
    .limit(30);

  if (rows.length === 0) return { posts: [], mode: "neon" };

  const postIds = rows.map((r) => r.post.id);
  const revRows = await db
    .select({ rev: postRevisions, authorHandle: users.handle, authorName: users.name })
    .from(postRevisions)
    .innerJoin(users, eq(postRevisions.authorId, users.id))
    .where(inArray(postRevisions.postId, postIds))
    .orderBy(postRevisions.editionNumber);

  const tagRows = await db
    .select({ postId: postTags.postId, name: tags.name })
    .from(postTags)
    .innerJoin(tags, eq(postTags.tagId, tags.id))
    .where(inArray(postTags.postId, postIds));

  const mapped: LivingPostDTO[] = rows.map(({ post, authorHandle, authorName }) => {
    const revisions: PostRevisionDTO[] = revRows
      .filter((r) => r.rev.postId === post.id)
      .map((r) => ({
        id: r.rev.id,
        editionNumber: r.rev.editionNumber,
        title: r.rev.title,
        summary: r.rev.summary,
        contentMd: r.rev.contentMd,
        changeNote: r.rev.changeNote,
        isMistakeCorrection: r.rev.isMistakeCorrection,
        authorHandle: r.authorHandle,
        authorName: r.authorName,
        contentSha256: r.rev.contentSha256,
        createdAt: r.rev.createdAt.toISOString(),
        sourcePatchId: r.rev.sourcePatchId,
      }));

    return {
      id: post.id,
      slug: post.slug,
      status: post.status,
      authorHandle,
      authorName,
      editionCount: post.editionCount,
      currentRevisionId: post.currentRevisionId ?? revisions.at(-1)?.id ?? "",
      tags: tagRows.filter((t) => t.postId === post.id).map((t) => t.name),
      freshnessStack: post.freshnessStack ?? [],
      lastVerifiedAt: post.lastVerifiedAt.toISOString(),
      writingTrail: {
        sessions: post.writingSessions,
        minutes: post.writingMinutes,
        snapshots: post.snapshotCount,
      },
      coauthors: [],
      forkedFrom: null,
      forks: [],
      revisions,
      patches: [],
      likeCount: post.likeCount,
      forkCount: post.forkCount,
      patchCount: post.patchCount,
      commentCount: post.commentCount,
      publishedAt: post.publishedAt.toISOString(),
      updatedAt: post.updatedAt.toISOString(),
    };
  });

  return { posts: mapped, mode: "neon" };
}

export async function getLivingPostBySlug(
  slug: string
): Promise<{ post: LivingPostDTO | null; mode: "neon" | "demo" }> {
  if (!isDatabaseConfigured()) {
    return { post: findDemoPostBySlug(slug) ?? null, mode: "demo" };
  }

  const db = getDb();
  const [row] = await db
    .select({ post: posts, authorHandle: users.handle, authorName: users.name })
    .from(posts)
    .innerJoin(users, eq(posts.authorId, users.id))
    .where(eq(posts.slug, slug))
    .limit(1);

  if (!row || row.post.status !== "published") return { post: null, mode: "neon" };

  const [revRows, patchRows, coauthorRows, tagRows, forkRows] = await Promise.all([
    db
      .select({ rev: postRevisions, authorHandle: users.handle, authorName: users.name })
      .from(postRevisions)
      .innerJoin(users, eq(postRevisions.authorId, users.id))
      .where(eq(postRevisions.postId, row.post.id))
      .orderBy(postRevisions.editionNumber),
    db
      .select({ patch: patches, authorHandle: users.handle, authorName: users.name })
      .from(patches)
      .innerJoin(users, eq(patches.authorId, users.id))
      .where(eq(patches.postId, row.post.id))
      .orderBy(desc(patches.createdAt)),
    db
      .select({ handle: users.handle, name: users.name })
      .from(postCoauthors)
      .innerJoin(users, eq(postCoauthors.userId, users.id))
      .where(eq(postCoauthors.postId, row.post.id)),
    db
      .select({ name: tags.name })
      .from(postTags)
      .innerJoin(tags, eq(postTags.tagId, tags.id))
      .where(eq(postTags.postId, row.post.id)),
    db
      .select({
        slug: posts.slug,
        editionCount: posts.editionCount,
        updatedAt: posts.updatedAt,
        currentRevisionId: posts.currentRevisionId,
        authorHandle: users.handle,
      })
      .from(posts)
      .innerJoin(users, eq(posts.authorId, users.id))
      .where(eq(posts.forkedFromPostId, row.post.id)),
  ]);

  let forkedFrom: LivingPostDTO["forkedFrom"] = null;
  if (row.post.forkedFromPostId) {
    const [parent] = await db
      .select({
        slug: posts.slug,
        currentRevisionId: posts.currentRevisionId,
        authorHandle: users.handle,
      })
      .from(posts)
      .innerJoin(users, eq(posts.authorId, users.id))
      .where(eq(posts.id, row.post.forkedFromPostId))
      .limit(1);
    if (parent) {
      const [parentRev] = row.post.forkedFromRevisionId
        ? await db
            .select({ title: postRevisions.title, editionNumber: postRevisions.editionNumber })
            .from(postRevisions)
            .where(eq(postRevisions.id, row.post.forkedFromRevisionId))
            .limit(1)
        : [];
      forkedFrom = {
        slug: parent.slug,
        title: parentRev?.title ?? parent.slug,
        authorHandle: parent.authorHandle,
        editionNumber: parentRev?.editionNumber ?? 1,
      };
    }
  }

  const revisions: PostRevisionDTO[] = revRows.map((r) => ({
    id: r.rev.id,
    editionNumber: r.rev.editionNumber,
    title: r.rev.title,
    summary: r.rev.summary,
    contentMd: r.rev.contentMd,
    changeNote: r.rev.changeNote,
    isMistakeCorrection: r.rev.isMistakeCorrection,
    authorHandle: r.authorHandle,
    authorName: r.authorName,
    contentSha256: r.rev.contentSha256,
    createdAt: r.rev.createdAt.toISOString(),
    sourcePatchId: r.rev.sourcePatchId,
  }));

  const mappedPatches: PatchDTO[] = patchRows.map((p) => ({
    id: p.patch.id,
    postId: p.patch.postId,
    baseRevisionId: p.patch.baseRevisionId,
    patchType: p.patch.patchType,
    anchorBlockId: p.patch.anchorBlockId,
    originalExcerpt: p.patch.originalExcerpt,
    proposedExcerpt: p.patch.proposedExcerpt,
    rationale: p.patch.rationale,
    status: p.patch.status,
    authorHandle: p.authorHandle,
    authorName: p.authorName,
    reviewNote: p.patch.reviewNote,
    createdAt: p.patch.createdAt.toISOString(),
  }));

  return {
    mode: "neon",
    post: {
      id: row.post.id,
      slug: row.post.slug,
      status: row.post.status,
      authorHandle: row.authorHandle,
      authorName: row.authorName,
      editionCount: row.post.editionCount,
      currentRevisionId: row.post.currentRevisionId ?? revisions.at(-1)?.id ?? "",
      tags: tagRows.map((t) => t.name),
      freshnessStack: row.post.freshnessStack ?? [],
      lastVerifiedAt: row.post.lastVerifiedAt.toISOString(),
      writingTrail: {
        sessions: row.post.writingSessions,
        minutes: row.post.writingMinutes,
        snapshots: row.post.snapshotCount,
      },
      coauthors: coauthorRows,
      forkedFrom,
      forks: forkRows.map((f) => ({
        slug: f.slug,
        title: f.slug,
        authorHandle: f.authorHandle,
        editionCount: f.editionCount,
        updatedAt: f.updatedAt.toISOString(),
      })),
      revisions,
      patches: mappedPatches,
      likeCount: row.post.likeCount,
      forkCount: row.post.forkCount,
      patchCount: row.post.patchCount,
      commentCount: row.post.commentCount,
      publishedAt: row.post.publishedAt.toISOString(),
      updatedAt: row.post.updatedAt.toISOString(),
    },
  };
}
