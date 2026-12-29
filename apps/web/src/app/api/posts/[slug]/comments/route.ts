import { NextRequest, NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import {
  createCommentSchema,
  getAppLimits,
  getPublicAppUrl,
  RATE_LIMIT_POLICIES,
  verifySameOriginRequest,
} from "@branchink/core";
import { comments, getDb, isDatabaseConfigured, posts, users } from "@branchink/db";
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
    return NextResponse.json({ error: "Comments are temporarily unavailable." }, { status: 503 });
  }

  const session = await getCurrentWebSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in to post a comment." }, { status: 401 });
  }
  if (session.emailVerified === false) {
    return NextResponse.json({ error: "Verify your email address before commenting." }, { status: 403 });
  }
  const limited = await enforceWebRateLimit(request, RATE_LIMIT_POLICIES.commentCreate, session.sub);
  if (limited) return limited;

  const { slug } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = createCommentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid comment." },
      { status: 400 }
    );
  }

  const db = getDb();
  const [post] = await db.select().from(posts).where(eq(posts.slug, slug)).limit(1);
  if (!post) return NextResponse.json({ error: "Post not found." }, { status: 404 });

  let depth = 0;
  let parentId: string | null = null;
  if (parsed.data.parentCommentId) {
    const [parent] = await db
      .select()
      .from(comments)
      .where(and(eq(comments.id, parsed.data.parentCommentId), eq(comments.postId, post.id)))
      .limit(1);
    if (!parent) {
      return NextResponse.json({ error: "Parent comment not found." }, { status: 404 });
    }
    depth = Math.min(getAppLimits().maxCommentDepth, parent.depth + 1);
    parentId = parent.id;
  }

  const commentId = crypto.randomUUID();
  await db.batch([
    db.insert(comments).values({
      id: commentId,
      postId: post.id,
      authorId: session.sub,
      parentCommentId: parentId,
      depth,
      replyType: parsed.data.replyType,
      bodyMd: parsed.data.bodyMd,
      status: "visible",
    }),
    db
      .update(posts)
      .set({ commentCount: sql`${posts.commentCount} + 1`, updatedAt: new Date() })
      .where(eq(posts.id, post.id)),
  ]);

  await createNotification({
    userId: post.authorId,
    actorId: session.sub,
    type: "comment",
    entitySlug: post.slug,
    message: `@${session.handle ?? "someone"} commented on your post.`,
  });

  const [authorRow] = await db
    .select({ name: users.name, handle: users.handle })
    .from(users)
    .where(eq(users.id, session.sub))
    .limit(1);

  return NextResponse.json(
    {
      ok: true,
      id: commentId,
      comment: {
        id: commentId,
        parentCommentId: parentId,
        depth,
        replyType: parsed.data.replyType,
        bodyMd: parsed.data.bodyMd,
        authorName: authorRow?.name ?? session.handle ?? "Member",
        authorHandle: authorRow?.handle ?? session.handle ?? "member",
        createdAt: new Date().toISOString(),
      },
    },
    { status: 201 }
  );
}
