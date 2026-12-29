import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { createCommentSchema } from "@branchink/core";
import { comments, getDb, isDatabaseConfigured, posts } from "@branchink/db";
import { getCurrentWebSession } from "@/lib/session";

const MAX_COMMENT_DEPTH = 4;

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "DATABASE_URL is not configured yet." }, { status: 503 });
  }

  const session = await getCurrentWebSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in to post a comment." }, { status: 401 });
  }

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
    depth = Math.min(MAX_COMMENT_DEPTH, parent.depth + 1);
    parentId = parent.id;
  }

  const commentId = crypto.randomUUID();
  await db.insert(comments).values({
    id: commentId,
    postId: post.id,
    authorId: session.sub,
    parentCommentId: parentId,
    depth,
    replyType: parsed.data.replyType,
    bodyMd: parsed.data.bodyMd,
    status: "visible",
  });

  await db
    .update(posts)
    .set({ commentCount: post.commentCount + 1, updatedAt: new Date() })
    .where(eq(posts.id, post.id));

  return NextResponse.json({ ok: true, id: commentId }, { status: 201 });
}
