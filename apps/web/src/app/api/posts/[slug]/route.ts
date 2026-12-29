import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import {
  getPublicAppUrl,
  newEditionSchema,
  RATE_LIMIT_POLICIES,
  renderSafeMarkdownHtml,
  sha256Hex,
  verifySameOriginRequest,
} from "@branchink/core";
import { getDb, isDatabaseConfigured, postRevisions, posts } from "@branchink/db";
import { getLivingPostBySlug } from "@/lib/posts";
import { enforceWebRateLimit } from "@/lib/rate-limit";
import { getCurrentWebSession } from "@/lib/session";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const session = await getCurrentWebSession();
  const result = await getLivingPostBySlug(slug, session?.sub);
  if (!result.post) {
    return NextResponse.json({ error: "Post not found." }, { status: 404 });
  }
  const isPublic = (!result.post.visibility || result.post.visibility === "public") && result.post.status === "published";
  return NextResponse.json(result, {
    headers: {
      "Cache-Control": isPublic ? "public, s-maxage=60, stale-while-revalidate=300" : "private, no-store",
    },
  });
}

/**
 * Publishes a new immutable Edition on an existing living post.
 */
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  if (!verifySameOriginRequest(request, getPublicAppUrl())) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Publishing is temporarily unavailable." }, { status: 503 });
  }

  const session = await getCurrentWebSession();
  if (!session) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (session.emailVerified === false) {
    return NextResponse.json({ error: "Verify your email address before editing posts." }, { status: 403 });
  }
  const limited = await enforceWebRateLimit(request, RATE_LIMIT_POLICIES.postUpdate, session.sub);
  if (limited) return limited;

  const { slug } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = newEditionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid edition payload." },
      { status: 400 }
    );
  }

  const db = getDb();
  const [post] = await db.select().from(posts).where(eq(posts.slug, slug)).limit(1);
  if (!post) return NextResponse.json({ error: "Post not found." }, { status: 404 });
  if (post.authorId !== session.sub) {
    return NextResponse.json({ error: "Only the author can publish a new edition. Suggest a Patch instead." }, { status: 403 });
  }

  const nextEdition = post.editionCount + 1;
  const revisionId = crypto.randomUUID();
  const renderedHtml = renderSafeMarkdownHtml(parsed.data.contentMd);
  const contentSha256 = (await sha256Hex(parsed.data.contentMd)).slice(0, 16);

  await db.batch([
    db.insert(postRevisions).values({
      id: revisionId,
      postId: post.id,
      editionNumber: nextEdition,
      authorId: session.sub,
      title: parsed.data.title,
      summary: parsed.data.summary,
      contentMd: parsed.data.contentMd,
      renderedHtml,
      contentSha256,
      changeNote: parsed.data.changeNote,
      isMistakeCorrection: parsed.data.isMistakeCorrection,
    }),
    db
      .update(posts)
      .set({
        currentRevisionId: revisionId,
        editionCount: nextEdition,
        ...(parsed.data.visibility ? { visibility: parsed.data.visibility } : {}),
        lastVerifiedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(posts.id, post.id)),
  ]);

  return NextResponse.json({ ok: true, revisionId, editionNumber: nextEdition });
}
