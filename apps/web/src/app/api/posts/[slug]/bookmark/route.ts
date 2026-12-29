import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getPublicAppUrl, RATE_LIMIT_POLICIES, verifySameOriginRequest } from "@branchink/core";
import { bookmarks, getDb, isDatabaseConfigured, posts } from "@branchink/db";
import { enforceWebRateLimit } from "@/lib/rate-limit";
import { getCurrentWebSession } from "@/lib/session";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  if (!verifySameOriginRequest(request, getPublicAppUrl())) {
    return NextResponse.json({ error: "Cross-origin request denied." }, { status: 403 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Bookmarks are temporarily unavailable." }, { status: 503 });
  }
  const session = await getCurrentWebSession();
  if (!session) return NextResponse.json({ error: "Sign in to bookmark posts." }, { status: 401 });
  const limited = await enforceWebRateLimit(request, RATE_LIMIT_POLICIES.bookmarkToggle, session.sub);
  if (limited) return limited;

  const { slug } = await context.params;
  const db = getDb();
  const [post] = await db.select({ id: posts.id }).from(posts).where(eq(posts.slug, slug)).limit(1);
  if (!post) return NextResponse.json({ error: "Post not found." }, { status: 404 });

  const [existing] = await db
    .select()
    .from(bookmarks)
    .where(and(eq(bookmarks.userId, session.sub), eq(bookmarks.postId, post.id)))
    .limit(1);

  if (existing) {
    await db
      .delete(bookmarks)
      .where(and(eq(bookmarks.userId, session.sub), eq(bookmarks.postId, post.id)));
    return NextResponse.json({ ok: true, bookmarked: false });
  }

  await db.insert(bookmarks).values({ userId: session.sub, postId: post.id }).onConflictDoNothing();
  return NextResponse.json({ ok: true, bookmarked: true });
}
