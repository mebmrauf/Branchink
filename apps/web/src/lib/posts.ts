import { and, asc, desc, eq, ilike, inArray, lt, or, sql } from "drizzle-orm";
import {
  getAppLimits,
  type AuthorProfileDTO,
  type CommentDTO,
  type LivingPostDTO,
  type PatchDTO,
  type PostRevisionDTO,
} from "@branchink/core";
import {
  bookmarks,
  comments,
  DEMO_POSTS,
  findDemoPostBySlug,
  follows,
  getDb,
  isDatabaseConfigured,
  outdatedReports,
  patches,
  postCoauthors,
  postRevisions,
  posts,
  postTags,
  reactions,
  tags,
  users,
} from "@branchink/db";

type PostFeedRow = {
  post: typeof posts.$inferSelect;
  authorHandle: string;
  authorName: string;
  authorImageUrl?: string | null;
};

/**
 * Hydrates a bounded page of post rows into LivingPostDTOs without fetching
 * full Markdown bodies or older revision payloads (keeps feed queries lean at scale).
 */
async function hydrateFeedRows(rows: PostFeedRow[]): Promise<LivingPostDTO[]> {
  if (rows.length === 0) return [];
  const db = getDb();
  const postIds = rows.map((r) => r.post.id);
  const currentRevIds = rows
    .map((r) => r.post.currentRevisionId)
    .filter((id): id is string => Boolean(id));

  const [revRows, tagRows, coauthorRows] = await Promise.all([
    currentRevIds.length > 0
      ? db
          .select({
            id: postRevisions.id,
            postId: postRevisions.postId,
            editionNumber: postRevisions.editionNumber,
            title: postRevisions.title,
            summary: postRevisions.summary,
            changeNote: postRevisions.changeNote,
            isMistakeCorrection: postRevisions.isMistakeCorrection,
            contentSha256: postRevisions.contentSha256,
            createdAt: postRevisions.createdAt,
            sourcePatchId: postRevisions.sourcePatchId,
            authorHandle: users.handle,
            authorName: users.name,
          })
          .from(postRevisions)
          .innerJoin(users, eq(postRevisions.authorId, users.id))
          .where(inArray(postRevisions.id, currentRevIds))
      : Promise.resolve([]),
    db
      .select({ postId: postTags.postId, name: tags.name })
      .from(postTags)
      .innerJoin(tags, eq(postTags.tagId, tags.id))
      .where(inArray(postTags.postId, postIds)),
    db
      .select({ postId: postCoauthors.postId, handle: users.handle, name: users.name })
      .from(postCoauthors)
      .innerJoin(users, eq(postCoauthors.userId, users.id))
      .where(inArray(postCoauthors.postId, postIds)),
  ]);

  const forkParentIds = Array.from(
    new Set(rows.map((r) => r.post.forkedFromPostId).filter((id): id is string => Boolean(id)))
  );
  const forkRevIds = Array.from(
    new Set(rows.map((r) => r.post.forkedFromRevisionId).filter((id): id is string => Boolean(id)))
  );

  const [parentRows, forkRevRows] = await Promise.all([
    forkParentIds.length > 0
      ? db
          .select({
            id: posts.id,
            slug: posts.slug,
            editionCount: posts.editionCount,
            authorHandle: users.handle,
          })
          .from(posts)
          .innerJoin(users, eq(posts.authorId, users.id))
          .where(inArray(posts.id, forkParentIds))
      : Promise.resolve([]),
    forkRevIds.length > 0
      ? db
          .select({ id: postRevisions.id, editionNumber: postRevisions.editionNumber })
          .from(postRevisions)
          .where(inArray(postRevisions.id, forkRevIds))
      : Promise.resolve([]),
  ]);

  const parentMeta = new Map(parentRows.map((p) => [p.id, p]));
  const forkRevNumbers = new Map(forkRevRows.map((r) => [r.id, r.editionNumber]));
  const revByPost = new Map(revRows.map((r) => [r.postId, r]));

  return rows.map(({ post, authorHandle, authorName, authorImageUrl }) => {
    const rev = revByPost.get(post.id);
    const revisions: PostRevisionDTO[] = rev
      ? [
          {
            id: rev.id,
            editionNumber: rev.editionNumber,
            title: rev.title,
            summary: rev.summary,
            contentMd: "",
            changeNote: rev.changeNote,
            isMistakeCorrection: rev.isMistakeCorrection,
            authorHandle: rev.authorHandle,
            authorName: rev.authorName,
            contentSha256: rev.contentSha256,
            createdAt: rev.createdAt.toISOString(),
            sourcePatchId: rev.sourcePatchId,
          },
        ]
      : [];

    const baseParent = post.forkedFromPostId ? parentMeta.get(post.forkedFromPostId) ?? null : null;
    const parent = baseParent
      ? {
          slug: baseParent.slug,
          title: baseParent.slug,
          authorHandle: baseParent.authorHandle,
          editionNumber:
            (post.forkedFromRevisionId ? forkRevNumbers.get(post.forkedFromRevisionId) : undefined) ??
            baseParent.editionCount,
        }
      : null;

    return {
      id: post.id,
      slug: post.slug,
      status: post.status,
      visibility: post.visibility,
      authorHandle,
      authorName,
      authorImageUrl: authorImageUrl ?? null,
      editionCount: post.editionCount,
      currentRevisionId: post.currentRevisionId ?? rev?.id ?? "",
      tags: tagRows.filter((t) => t.postId === post.id).map((t) => t.name),
      freshnessStack: post.freshnessStack ?? [],
      lastVerifiedAt: post.lastVerifiedAt.toISOString(),
      writingTrail: {
        sessions: post.writingSessions,
        minutes: post.writingMinutes,
        snapshots: post.snapshotCount,
      },
      coauthors: coauthorRows.filter((c) => c.postId === post.id).map((c) => ({ handle: c.handle, name: c.name })),
      forkedFrom: parent,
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
}

function parseCursor(cursor?: string): { publishedAt: Date; id: string } | null {
  if (!cursor) return null;
  const sep = cursor.lastIndexOf("|");
  if (sep <= 0) return null;
  const dateStr = cursor.slice(0, sep);
  const id = cursor.slice(sep + 1);
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime()) || !id || id.length > 128) return null;
  return { publishedAt: d, id };
}

/**
 * Keyset-paginated public feed backed by `posts_feed_idx (published_at, id)`.
 * Never uses OFFSET, so page depth stays O(log N) even at millions of posts.
 */
export async function listLivingPosts(options?: {
  cursor?: string;
  limit?: number;
  feed?: "all" | "following";
  viewerUserId?: string;
}): Promise<{ posts: LivingPostDTO[]; nextCursor: string | null; mode: "neon" | "demo" }> {
  if (!isDatabaseConfigured()) {
    if (options?.feed === "following") {
      return { posts: [], nextCursor: null, mode: "demo" };
    }
    return { posts: DEMO_POSTS, nextCursor: null, mode: "demo" };
  }

  const limits = getAppLimits();
  const pageSize = Math.max(1, Math.min(options?.limit ?? limits.homePosts, limits.feedQuery));
  const parsedCursor = parseCursor(options?.cursor);
  const db = getDb();

  let baseClause = and(eq(posts.status, "published"), eq(posts.visibility, "public"));
  if (options?.feed === "following") {
    if (!options.viewerUserId) {
      return { posts: [], nextCursor: null, mode: "neon" };
    }
    const followingRows = await db
      .select({ followingId: follows.followingId })
      .from(follows)
      .where(eq(follows.followerId, options.viewerUserId))
      .limit(500);
    const authorIds = Array.from(new Set([options.viewerUserId, ...followingRows.map((r) => r.followingId)]));
    if (authorIds.length === 0) {
      return { posts: [], nextCursor: null, mode: "neon" };
    }
    baseClause = and(
      eq(posts.status, "published"),
      inArray(posts.authorId, authorIds),
      or(
        eq(posts.visibility, "public"),
        eq(posts.visibility, "followers"),
        and(eq(posts.visibility, "private"), eq(posts.authorId, options.viewerUserId))
      )
    );
  }

  const whereClause = parsedCursor
    ? and(
        baseClause,
        or(
          lt(posts.publishedAt, parsedCursor.publishedAt),
          and(eq(posts.publishedAt, parsedCursor.publishedAt), lt(posts.id, parsedCursor.id))
        )
      )
    : baseClause;

  const rows = await db
    .select({
      post: posts,
      authorHandle: users.handle,
      authorName: users.name,
      authorImageUrl: users.imageKey,
    })
    .from(posts)
    .innerJoin(users, eq(posts.authorId, users.id))
    .where(whereClause)
    .orderBy(desc(posts.publishedAt), desc(posts.id))
    .limit(pageSize + 1);

  const hasMore = rows.length > pageSize;
  const slice = hasMore ? rows.slice(0, pageSize) : rows;
  const mapped = await hydrateFeedRows(slice);
  const last = slice.at(-1)?.post;
  const nextCursor = hasMore && last ? `${last.publishedAt.toISOString()}|${last.id}` : null;

  return { posts: mapped, nextCursor, mode: "neon" };
}

/**
 * Returns the most-used published topic tags, hard-capped so topic bars never grow unbounded.
 */
export async function listTopTags(limit: number = getAppLimits().homeTopics): Promise<Array<{ name: string; count: number }>> {
  const safeLimit = Math.max(1, Math.min(limit, getAppLimits().searchTopics));
  if (!isDatabaseConfigured()) {
    const counts = new Map<string, number>();
    for (const post of DEMO_POSTS) {
      for (const t of post.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .slice(0, safeLimit);
  }

  const db = getDb();
  return db
    .select({
      name: tags.name,
      count: sql<number>`count(*)::int`,
    })
    .from(postTags)
    .innerJoin(tags, eq(postTags.tagId, tags.id))
    .innerJoin(posts, eq(postTags.postId, posts.id))
    .where(and(eq(posts.status, "published"), eq(posts.visibility, "public")))
    .groupBy(tags.name)
    .orderBy(desc(sql`count(*)`), asc(tags.name))
    .limit(safeLimit);
}

export async function getLivingPostBySlug(
  slug: string,
  viewerUserId?: string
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

  if (!row) return { post: null, mode: "neon" };

  const isOwner = Boolean(viewerUserId && viewerUserId === row.post.authorId);
  if (row.post.status !== "published" && !(row.post.status === "removed" && isOwner)) {
    return { post: null, mode: "neon" };
  }
  if (row.post.visibility === "private" && !isOwner) {
    return { post: null, mode: "neon" };
  }
  if (row.post.visibility === "followers" && !isOwner) {
    if (!viewerUserId) return { post: null, mode: "neon" };
    const [followMatch] = await db
      .select({ followerId: follows.followerId })
      .from(follows)
      .where(and(eq(follows.followerId, viewerUserId), eq(follows.followingId, row.post.authorId)))
      .limit(1);
    if (!followMatch) return { post: null, mode: "neon" };
  }

  const limits = getAppLimits();
  const [revRows, patchRows, coauthorRows, tagRows, forkRows, commentRows, viewerReactionRows, viewerBookmarkRows, viewerOutdatedRows] = await Promise.all([
    db
      .select({ rev: postRevisions, authorHandle: users.handle, authorName: users.name })
      .from(postRevisions)
      .innerJoin(users, eq(postRevisions.authorId, users.id))
      .where(eq(postRevisions.postId, row.post.id))
      .orderBy(postRevisions.editionNumber)
      .limit(50),
    db
      .select({ patch: patches, authorHandle: users.handle, authorName: users.name })
      .from(patches)
      .innerJoin(users, eq(patches.authorId, users.id))
      .where(eq(patches.postId, row.post.id))
      .orderBy(desc(patches.createdAt))
      .limit(limits.patchesPerPost),
    db
      .select({ handle: users.handle, name: users.name })
      .from(postCoauthors)
      .innerJoin(users, eq(postCoauthors.userId, users.id))
      .where(eq(postCoauthors.postId, row.post.id))
      .limit(20),
    db
      .select({ name: tags.name })
      .from(postTags)
      .innerJoin(tags, eq(postTags.tagId, tags.id))
      .where(eq(postTags.postId, row.post.id))
      .limit(10),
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
      .where(eq(posts.forkedFromPostId, row.post.id))
      .limit(limits.forksPerPost),
    db
      .select({
        comment: comments,
        authorHandle: users.handle,
        authorName: users.name,
        authorImage: users.imageKey,
      })
      .from(comments)
      .innerJoin(users, eq(comments.authorId, users.id))
      .where(and(eq(comments.postId, row.post.id), eq(comments.status, "visible")))
      .orderBy(asc(comments.createdAt))
      .limit(limits.commentsPerPost),
    viewerUserId
      ? db
          .select()
          .from(reactions)
          .where(and(eq(reactions.userId, viewerUserId), eq(reactions.postId, row.post.id)))
          .limit(1)
      : Promise.resolve([]),
    viewerUserId
      ? db
          .select()
          .from(bookmarks)
          .where(and(eq(bookmarks.userId, viewerUserId), eq(bookmarks.postId, row.post.id)))
          .limit(1)
      : Promise.resolve([]),
    viewerUserId && row.post.currentRevisionId
      ? db
          .select()
          .from(outdatedReports)
          .where(
            and(
              eq(outdatedReports.userId, viewerUserId),
              eq(outdatedReports.revisionId, row.post.currentRevisionId)
            )
          )
          .limit(1)
      : Promise.resolve([]),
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
      visibility: row.post.visibility,
      moderationNote: isOwner ? row.post.moderationNote ?? null : null,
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
      comments: commentRows.map<CommentDTO>((c) => ({
        id: c.comment.id,
        postId: c.comment.postId,
        parentCommentId: c.comment.parentCommentId,
        depth: c.comment.depth,
        replyType: c.comment.replyType,
        bodyMd: c.comment.bodyMd,
        authorHandle: c.authorHandle,
        authorName: c.authorName,
        authorImage: c.authorImage,
        createdAt: c.comment.createdAt.toISOString(),
      })),
      viewerHasLiked: viewerReactionRows.length > 0,
      viewerHasBookmarked: viewerBookmarkRows.length > 0,
      viewerHasFlaggedOutdated: viewerOutdatedRows.length > 0,
      outdatedCount: row.post.outdatedCount,
      likeCount: row.post.likeCount,
      forkCount: row.post.forkCount,
      patchCount: row.post.patchCount,
      commentCount: row.post.commentCount,
      publishedAt: row.post.publishedAt.toISOString(),
      updatedAt: row.post.updatedAt.toISOString(),
    },
  };
}

/**
 * Direct SQL search across ALL published posts (never capped to the newest 30 in JS).
 */
export async function searchLivingPosts(
  query: string,
  tag?: string
): Promise<{ posts: LivingPostDTO[]; mode: "neon" | "demo" }> {
  const q = query.trim();
  const t = tag?.trim().toLowerCase() ?? "";

  if (!isDatabaseConfigured()) {
    const qLower = q.toLowerCase();
    const filtered = DEMO_POSTS.filter((post) => {
      const latest = post.revisions.at(-1);
      if (!latest) return false;
      const matchesTag = !t || post.tags.some((item) => item.toLowerCase() === t);
      if (!matchesTag) return false;
      if (!qLower) return true;
      const haystack = [latest.title, latest.summary, post.authorHandle, post.authorName, ...post.tags, ...post.freshnessStack]
        .join(" ")
        .toLowerCase();
      return haystack.includes(qLower);
    });
    return { posts: filtered, mode: "demo" };
  }

  const limits = getAppLimits();
  const db = getDb();
  const pattern = `%${q}%`;

  const conditions = [eq(posts.status, "published"), eq(posts.visibility, "public")];
  if (t) {
    conditions.push(
      sql`EXISTS (
        SELECT 1 FROM ${postTags} pt
        INNER JOIN ${tags} tg ON tg.id = pt.tag_id
        WHERE pt.post_id = ${posts.id} AND lower(tg.name) = ${t}
      )`
    );
  }
  if (q) {
    const ftsExpr = sql`to_tsvector('english', ${postRevisions.title} || ' ' || ${postRevisions.summary})`;
    const tsQuery = sql`plainto_tsquery('english', ${q})`;
    const searchCond = or(
      sql`${ftsExpr} @@ ${tsQuery}`,
      ilike(users.handle, pattern),
      ilike(users.name, pattern),
      sql`EXISTS (
        SELECT 1 FROM ${postTags} pt
        INNER JOIN ${tags} tg ON tg.id = pt.tag_id
        WHERE pt.post_id = ${posts.id} AND tg.name ILIKE ${pattern}
      )`
    );
    if (searchCond) conditions.push(searchCond);
  }

  const rows = await db
    .select({
      post: posts,
      authorHandle: users.handle,
      authorName: users.name,
      authorImageUrl: users.imageKey,
    })
    .from(posts)
    .innerJoin(users, eq(posts.authorId, users.id))
    .innerJoin(postRevisions, eq(posts.currentRevisionId, postRevisions.id))
    .where(and(...conditions))
    .orderBy(
      q
        ? desc(
            sql`ts_rank(to_tsvector('english', ${postRevisions.title} || ' ' || ${postRevisions.summary}), plainto_tsquery('english', ${q}))`
          )
        : desc(posts.publishedAt),
      desc(posts.publishedAt),
      desc(posts.id)
    )
    .limit(limits.searchResults + 1);

  return { posts: await hydrateFeedRows(rows), mode: "neon" };
}

/**
 * Queries the author's published posts and SQL aggregate stats directly (works at any scale).
 */
export async function getAuthorProfile(
  handle: string,
  viewerUserId?: string
): Promise<{ profile: AuthorProfileDTO | null; posts: LivingPostDTO[]; mode: "neon" | "demo" }> {
  const normalized = handle.trim().toLowerCase();

  if (!isDatabaseConfigured()) {
    const matchedPosts = DEMO_POSTS.filter((p) => p.authorHandle.toLowerCase() === normalized);
    if (matchedPosts.length === 0) return { profile: null, posts: [], mode: "demo" };
    const first = matchedPosts[0]!;
    return {
      mode: "demo",
      posts: matchedPosts,
      profile: {
        id: `demo-user-${first.authorHandle}`,
        handle: first.authorHandle,
        name: first.authorName,
        bio: "Sample author profile for preview mode.",
        imageUrl: null,
        readmeMd: "",
        readmeHtml: "",
        createdAt: first.publishedAt,
        viewerIsFollowing: false,
        stats: {
          posts: matchedPosts.length,
          editions: matchedPosts.reduce((sum, p) => sum + p.editionCount, 0),
          coauthoredPatches: 0,
          forksCreated: matchedPosts.filter((p) => p.forkedFrom !== null).length,
          followers: 0,
          following: 0,
        },
      },
    };
  }

  const limits = getAppLimits();
  const db = getDb();
  const [userRow] = await db.select().from(users).where(eq(users.handle, normalized)).limit(1);
  if (!userRow) return { profile: null, posts: [], mode: "neon" };

  const isSelf = Boolean(viewerUserId && viewerUserId === userRow.id);
  const viewerFollowRows =
    viewerUserId && !isSelf
      ? await db
          .select()
          .from(follows)
          .where(and(eq(follows.followerId, viewerUserId), eq(follows.followingId, userRow.id)))
          .limit(1)
      : [];
  const isFollower = viewerFollowRows.length > 0;
  const profilePostFilter = isSelf
    ? and(eq(posts.authorId, userRow.id), eq(posts.status, "published"))
    : isFollower
    ? and(
        eq(posts.authorId, userRow.id),
        eq(posts.status, "published"),
        or(eq(posts.visibility, "public"), eq(posts.visibility, "followers"))
      )
    : and(
        eq(posts.authorId, userRow.id),
        eq(posts.status, "published"),
        eq(posts.visibility, "public")
      );

  const [postRows, [agg], [coauthCount], [followerAgg], [followingAgg]] = await Promise.all([
    db
      .select({
        post: posts,
        authorHandle: users.handle,
        authorName: users.name,
        authorImageUrl: users.imageKey,
      })
      .from(posts)
      .innerJoin(users, eq(posts.authorId, users.id))
      .where(profilePostFilter)
      .orderBy(desc(posts.publishedAt), desc(posts.id))
      .limit(limits.homePosts),
    db
      .select({
        postCount: sql<number>`count(*)::int`,
        editionTotal: sql<number>`coalesce(sum(${posts.editionCount}), 0)::int`,
        forkTotal: sql<number>`count(*) filter (where ${posts.forkedFromPostId} is not null)::int`,
      })
      .from(posts)
      .where(profilePostFilter),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(postCoauthors)
      .where(eq(postCoauthors.userId, userRow.id)),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(follows)
      .where(eq(follows.followingId, userRow.id)),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(follows)
      .where(eq(follows.followerId, userRow.id)),
  ]);

  const authoredPosts = await hydrateFeedRows(postRows);

  return {
    mode: "neon",
    posts: authoredPosts,
    profile: {
      id: userRow.id,
      handle: userRow.handle,
      name: userRow.name,
      bio: userRow.bio,
      imageUrl: userRow.imageKey,
      readmeMd: userRow.profileReadmeMd,
      readmeHtml: userRow.profileReadmeHtml,
      createdAt: userRow.createdAt.toISOString(),
      viewerIsFollowing: viewerFollowRows.length > 0,
      stats: {
        posts: agg?.postCount ?? 0,
        editions: agg?.editionTotal ?? 0,
        coauthoredPatches: coauthCount?.count ?? 0,
        forksCreated: agg?.forkTotal ?? 0,
        followers: followerAgg?.count ?? 0,
        following: followingAgg?.count ?? 0,
      },
    },
  };
}

export async function listBookmarkedPostsForUser(userId: string): Promise<LivingPostDTO[]> {
  if (!isDatabaseConfigured()) return [];
  const db = getDb();
  const rows = await db
    .select({
      post: posts,
      authorHandle: users.handle,
      authorName: users.name,
      authorImageUrl: users.imageKey,
    })
    .from(bookmarks)
    .innerJoin(posts, eq(bookmarks.postId, posts.id))
    .innerJoin(users, eq(posts.authorId, users.id))
    .where(
      and(
        eq(bookmarks.userId, userId),
        eq(posts.status, "published"),
        or(
          eq(posts.visibility, "public"),
          eq(posts.authorId, userId),
          and(
            eq(posts.visibility, "followers"),
            sql`EXISTS (SELECT 1 FROM ${follows} f WHERE f.follower_id = ${userId} AND f.following_id = ${posts.authorId})`
          )
        )
      )
    )
    .orderBy(desc(bookmarks.createdAt))
    .limit(getAppLimits().bookmarksLimit);

  return hydrateFeedRows(rows);
}

export async function listActiveAuthors(limit = 5): Promise<
  Array<{
    handle: string;
    name: string;
    imageUrl: string | null;
    postCount: number;
  }>
> {
  if (!isDatabaseConfigured()) {
    const seen = new Map<string, { handle: string; name: string; imageUrl: string | null; postCount: number }>();
    for (const p of DEMO_POSTS) {
      const existing = seen.get(p.authorHandle);
      if (existing) existing.postCount++;
      else seen.set(p.authorHandle, { handle: p.authorHandle, name: p.authorName, imageUrl: null, postCount: 1 });
    }
    return Array.from(seen.values()).slice(0, limit);
  }
  const db = getDb();
  const rows = await db
    .select({
      handle: users.handle,
      name: users.name,
      imageUrl: users.imageKey,
      postCount: sql<number>`count(${posts.id})::int`,
    })
    .from(users)
    .innerJoin(posts, and(eq(posts.authorId, users.id), eq(posts.status, "published"), eq(posts.visibility, "public")))
    .where(eq(users.status, "active"))
    .groupBy(users.id, users.handle, users.name, users.imageKey)
    .orderBy(desc(sql`count(${posts.id})`), asc(users.handle))
    .limit(Math.max(1, Math.min(limit, 10)));

  return rows;
}
