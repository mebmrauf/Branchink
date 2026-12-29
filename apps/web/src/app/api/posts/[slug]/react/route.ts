import { NextRequest, NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { getPublicAppUrl, RATE_LIMIT_POLICIES, verifySameOriginRequest } from "@branchink/core";
import { getDb, isDatabaseConfigured, posts, reactions } from "@branchink/db";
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
    return NextResponse.json({ error: "Reactions are temporarily unavailable." }, { status: 503 });
  }

  const session = await getCurrentWebSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in to appreciate posts." }, { status: 401 });
  }
  const limited = await enforceWebRateLimit(request, RATE_LIMIT_POLICIES.reactionToggle, session.sub);
  if (limited) return limited;

  const { slug } = await context.params;
  const db = getDb();
  const [post] = await db.select().from(posts).where(eq(posts.slug, slug)).limit(1);
  if (!post) return NextResponse.json({ error: "Post not found." }, { status: 404 });

  const [existing] = await db
    .select()
    .from(reactions)
    .where(and(eq(reactions.userId, session.sub), eq(reactions.postId, post.id)))
    .limit(1);

  if (existing) {
    const [, updatedRows] = await db.batch([
      db
        .delete(reactions)
        .where(and(eq(reactions.userId, session.sub), eq(reactions.postId, post.id))),
      db
        .update(posts)
        .set({ likeCount: sql`GREATEST(0, ${posts.likeCount} - 1)` })
        .where(eq(posts.id, post.id))
        .returning({ likeCount: posts.likeCount }),
    ]);
    return NextResponse.json({ ok: true, liked: false, likeCount: updatedRows[0]?.likeCount ?? 0 });
  }

  const [insertedRows, updatedRows] = await db.batch([
    db
      .insert(reactions)
      .values({ userId: session.sub, postId: post.id })
      .onConflictDoNothing()
      .returning({ postId: reactions.postId }),
    db.select({ likeCount: posts.likeCount }).from(posts).where(eq(posts.id, post.id)).limit(1),
  ]);
  if (insertedRows.length > 0) {
    const [inc] = await db
      .update(posts)
      .set({ likeCount: sql`${posts.likeCount} + 1` })
      .where(eq(posts.id, post.id))
      .returning({ likeCount: posts.likeCount });
    return NextResponse.json({ ok: true, liked: true, likeCount: inc?.likeCount ?? 0 });
  }
  return NextResponse.json({ ok: true, liked: true, likeCount: updatedRows[0]?.likeCount ?? post.likeCount });
}
