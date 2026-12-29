import { NextRequest, NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { getPublicAppUrl, RATE_LIMIT_POLICIES, verifySameOriginRequest } from "@branchink/core";
import { getDb, isDatabaseConfigured, outdatedReports, posts } from "@branchink/db";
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
    return NextResponse.json({ error: "Flagging is temporarily unavailable." }, { status: 503 });
  }
  const session = await getCurrentWebSession();
  if (!session) return NextResponse.json({ error: "Sign in to flag an outdated Edition." }, { status: 401 });
  if (session.emailVerified === false) {
    return NextResponse.json({ error: "Verify your email address before flagging posts." }, { status: 403 });
  }
  const limited = await enforceWebRateLimit(request, RATE_LIMIT_POLICIES.outdatedFlag, session.sub);
  if (limited) return limited;

  const { slug } = await context.params;
  const db = getDb();
  const [post] = await db
    .select({ id: posts.id, currentRevisionId: posts.currentRevisionId, outdatedCount: posts.outdatedCount })
    .from(posts)
    .where(eq(posts.slug, slug))
    .limit(1);
  if (!post || !post.currentRevisionId) {
    return NextResponse.json({ error: "Post not found." }, { status: 404 });
  }

  const [existing] = await db
    .select()
    .from(outdatedReports)
    .where(
      and(
        eq(outdatedReports.userId, session.sub),
        eq(outdatedReports.revisionId, post.currentRevisionId)
      )
    )
    .limit(1);

  if (existing) {
    const deleted = await db
      .delete(outdatedReports)
      .where(
        and(
          eq(outdatedReports.userId, session.sub),
          eq(outdatedReports.revisionId, post.currentRevisionId)
        )
      )
      .returning({ revisionId: outdatedReports.revisionId });
    if (deleted.length > 0) {
      const [dec] = await db
        .update(posts)
        .set({ outdatedCount: sql`GREATEST(0, ${posts.outdatedCount} - 1)` })
        .where(eq(posts.id, post.id))
        .returning({ outdatedCount: posts.outdatedCount });
      return NextResponse.json({
        ok: true,
        flagged: false,
        outdatedCount: dec?.outdatedCount ?? Math.max(0, post.outdatedCount - 1),
      });
    }
    return NextResponse.json({ ok: true, flagged: false, outdatedCount: post.outdatedCount });
  }

  const inserted = await db
    .insert(outdatedReports)
    .values({ userId: session.sub, revisionId: post.currentRevisionId, postId: post.id })
    .onConflictDoNothing()
    .returning({ revisionId: outdatedReports.revisionId });
  if (inserted.length > 0) {
    const [inc] = await db
      .update(posts)
      .set({ outdatedCount: sql`${posts.outdatedCount} + 1` })
      .where(eq(posts.id, post.id))
      .returning({ outdatedCount: posts.outdatedCount });
    return NextResponse.json({
      ok: true,
      flagged: true,
      outdatedCount: inc?.outdatedCount ?? post.outdatedCount + 1,
    });
  }
  return NextResponse.json({ ok: true, flagged: true, outdatedCount: post.outdatedCount });
}
