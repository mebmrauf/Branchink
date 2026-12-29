import { NextRequest, NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import {
  getPublicAppUrl,
  randomTokenHex,
  RATE_LIMIT_POLICIES,
  renderSafeMarkdownHtml,
  sha256Hex,
  slugifyTitle,
  verifySameOriginRequest,
} from "@branchink/core";
import { follows, getDb, isDatabaseConfigured, postRevisions, posts } from "@branchink/db";
import { createNotification } from "@/lib/notifications";
import { enforceWebRateLimit } from "@/lib/rate-limit";
import { getCurrentWebSession } from "@/lib/session";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  if (!verifySameOriginRequest(request, getPublicAppUrl())) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Forking is temporarily unavailable." }, { status: 503 });
  }

  const session = await getCurrentWebSession();
  if (!session) return NextResponse.json({ error: "Sign in to fork this post." }, { status: 401 });
  if (session.emailVerified === false) {
    return NextResponse.json({ error: "Verify your email address before forking posts." }, { status: 403 });
  }
  const limited = await enforceWebRateLimit(request, RATE_LIMIT_POLICIES.postFork, session.sub);
  if (limited) return limited;

  const { slug } = await context.params;
  const db = getDb();
  const [source] = await db.select().from(posts).where(eq(posts.slug, slug)).limit(1);
  if (!source || !source.currentRevisionId) {
    return NextResponse.json({ error: "Source post not found." }, { status: 404 });
  }
  if (source.visibility === "private" && source.authorId !== session.sub) {
    return NextResponse.json({ error: "Private posts cannot be forked." }, { status: 403 });
  }
  if (source.visibility === "followers" && source.authorId !== session.sub) {
    const [followMatch] = await db
      .select({ followerId: follows.followerId })
      .from(follows)
      .where(and(eq(follows.followerId, session.sub), eq(follows.followingId, source.authorId)))
      .limit(1);
    if (!followMatch) {
      return NextResponse.json({ error: "Follow the author to fork this post." }, { status: 403 });
    }
  }

  const [sourceRev] = await db
    .select()
    .from(postRevisions)
    .where(eq(postRevisions.id, source.currentRevisionId))
    .limit(1);
  if (!sourceRev) return NextResponse.json({ error: "Source revision not found." }, { status: 404 });

  const forkId = crypto.randomUUID();
  const revId = crypto.randomUUID();
  const forkSlug = `${slugifyTitle(sourceRev.title)}-fork-${randomTokenHex(3)}`;
  const contentSha256 = (await sha256Hex(sourceRev.contentMd)).slice(0, 16);

  await db.batch([
    db.insert(posts).values({
      id: forkId,
      authorId: session.sub,
      slug: forkSlug,
      status: "published",
      currentRevisionId: revId,
      editionCount: 1,
      forkedFromPostId: source.id,
      forkedFromRevisionId: sourceRev.id,
      rootPostId: source.rootPostId,
      freshnessStack: source.freshnessStack,
    }),
    db.insert(postRevisions).values({
      id: revId,
      postId: forkId,
      editionNumber: 1,
      authorId: session.sub,
      title: `${sourceRev.title} (Fork)`,
      summary: sourceRev.summary,
      contentMd: sourceRev.contentMd,
      renderedHtml: renderSafeMarkdownHtml(sourceRev.contentMd),
      contentSha256,
      changeNote: `Forked from edition v${sourceRev.editionNumber}`,
      isMistakeCorrection: false,
    }),
    db
      .update(posts)
      .set({ forkCount: sql`${posts.forkCount} + 1`, updatedAt: new Date() })
      .where(eq(posts.id, source.id)),
  ]);

  await createNotification({
    userId: source.authorId,
    actorId: session.sub,
    type: "fork",
    entitySlug: forkSlug,
    message: `@${session.handle ?? "someone"} forked your post "${sourceRev.title}".`,
  });

  return NextResponse.json({ ok: true, slug: forkSlug }, { status: 201 });
}
