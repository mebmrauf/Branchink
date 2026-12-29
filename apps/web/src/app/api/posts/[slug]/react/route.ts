import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { RATE_LIMIT_POLICIES } from "@branchink/core";
import { getDb, isDatabaseConfigured, posts, reactions } from "@branchink/db";
import { enforceWebRateLimit } from "@/lib/rate-limit";
import { getCurrentWebSession } from "@/lib/session";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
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
    await db
      .delete(reactions)
      .where(and(eq(reactions.userId, session.sub), eq(reactions.postId, post.id)));
    const nextCount = Math.max(0, post.likeCount - 1);
    await db.update(posts).set({ likeCount: nextCount }).where(eq(posts.id, post.id));
    return NextResponse.json({ ok: true, liked: false, likeCount: nextCount });
  }

  await db.insert(reactions).values({ userId: session.sub, postId: post.id }).onConflictDoNothing();
  const nextCount = post.likeCount + 1;
  await db.update(posts).set({ likeCount: nextCount }).where(eq(posts.id, post.id));
  return NextResponse.json({ ok: true, liked: true, likeCount: nextCount });
}
