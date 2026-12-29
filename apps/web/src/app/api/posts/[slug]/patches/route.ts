import { NextRequest, NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import {
  createPatchSchema,
  getPublicAppUrl,
  RATE_LIMIT_POLICIES,
  renderSafeMarkdownHtml,
  reviewPatchSchema,
  sha256Hex,
  verifySameOriginRequest,
} from "@branchink/core";
import { getDb, isDatabaseConfigured, patches, postCoauthors, postRevisions, posts } from "@branchink/db";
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
    return NextResponse.json({ error: "Patch submissions are temporarily unavailable." }, { status: 503 });
  }

  const session = await getCurrentWebSession();
  if (!session) return NextResponse.json({ error: "Sign in to propose a patch." }, { status: 401 });
  if (session.emailVerified === false) {
    return NextResponse.json({ error: "Verify your email address before proposing patches." }, { status: 403 });
  }
  const limited = await enforceWebRateLimit(request, RATE_LIMIT_POLICIES.patchCreate, session.sub);
  if (limited) return limited;

  const { slug } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = createPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid patch details." },
      { status: 400 }
    );
  }

  const db = getDb();
  const [post] = await db.select().from(posts).where(eq(posts.slug, slug)).limit(1);
  if (!post) return NextResponse.json({ error: "Post not found." }, { status: 404 });

  const patchId = crypto.randomUUID();
  await db.batch([
    db.insert(patches).values({
      id: patchId,
      postId: post.id,
      baseRevisionId: parsed.data.baseRevisionId,
      authorId: session.sub,
      patchType: parsed.data.patchType,
      anchorBlockId: parsed.data.anchorBlockId,
      originalExcerpt: parsed.data.originalExcerpt,
      proposedExcerpt: parsed.data.proposedExcerpt,
      rationale: parsed.data.rationale,
      status: "open",
    }),
    db
      .update(posts)
      .set({ patchCount: sql`${posts.patchCount} + 1`, updatedAt: new Date() })
      .where(eq(posts.id, post.id)),
  ]);

  await createNotification({
    userId: post.authorId,
    actorId: session.sub,
    type: "patch",
    entitySlug: post.slug,
    message: `@${session.handle ?? "someone"} proposed a ${parsed.data.patchType} patch on your post.`,
  });

  return NextResponse.json({ ok: true, patchId }, { status: 201 });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  if (!verifySameOriginRequest(request, getPublicAppUrl())) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Patch review is temporarily unavailable." }, { status: 503 });
  }

  const session = await getCurrentWebSession();
  if (!session) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const limited = await enforceWebRateLimit(request, RATE_LIMIT_POLICIES.patchReview, session.sub);
  if (limited) return limited;

  const { slug } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = reviewPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid review payload." }, { status: 400 });
  }

  const db = getDb();
  const [post] = await db.select().from(posts).where(eq(posts.slug, slug)).limit(1);
  if (!post) return NextResponse.json({ error: "Post not found." }, { status: 404 });
  if (post.authorId !== session.sub) {
    return NextResponse.json({ error: "Only the post author can review patches." }, { status: 403 });
  }

  const [patch] = await db
    .select()
    .from(patches)
    .where(and(eq(patches.id, parsed.data.patchId), eq(patches.postId, post.id)))
    .limit(1);

  if (!patch || patch.status !== "open") {
    return NextResponse.json({ error: "Patch is not open." }, { status: 409 });
  }

  if (parsed.data.decision === "reject") {
    await db
      .update(patches)
      .set({
        status: "rejected",
        reviewedBy: session.sub,
        reviewedAt: new Date(),
        reviewNote: parsed.data.reviewNote,
      })
      .where(eq(patches.id, patch.id));
    await createNotification({
      userId: patch.authorId,
      actorId: session.sub,
      type: "patch_review",
      entitySlug: post.slug,
      message: `@${session.handle ?? "the author"} rejected your ${patch.patchType} patch.`,
    });
    return NextResponse.json({ ok: true, status: "rejected" });
  }

  // Accept: create a new immutable Edition applying the patch excerpt & credit co-author.
  const [currentRev] = post.currentRevisionId
    ? await db.select().from(postRevisions).where(eq(postRevisions.id, post.currentRevisionId)).limit(1)
    : [];
  if (!currentRev) return NextResponse.json({ error: "Current revision missing." }, { status: 500 });

  const updatedMd = currentRev.contentMd.includes(patch.originalExcerpt)
    ? currentRev.contentMd.replace(patch.originalExcerpt, patch.proposedExcerpt)
    : `${currentRev.contentMd}\n\n${patch.proposedExcerpt}`;

  const nextEdition = post.editionCount + 1;
  const newRevId = crypto.randomUUID();
  const renderedHtml = renderSafeMarkdownHtml(updatedMd);
  const contentSha256 = (await sha256Hex(updatedMd)).slice(0, 16);

  const insertRevOp = db.insert(postRevisions).values({
    id: newRevId,
    postId: post.id,
    editionNumber: nextEdition,
    authorId: session.sub,
    sourcePatchId: patch.id,
    title: currentRev.title,
    summary: currentRev.summary,
    contentMd: updatedMd,
    renderedHtml,
    contentSha256,
    changeNote: parsed.data.reviewNote || `Accepted ${patch.patchType} patch`,
    isMistakeCorrection: patch.patchType === "correction",
  });
  const updatePostOp = db
    .update(posts)
    .set({ currentRevisionId: newRevId, editionCount: nextEdition, updatedAt: new Date() })
    .where(eq(posts.id, post.id));
  const updatePatchOp = db
    .update(patches)
    .set({
      status: "accepted",
      reviewedBy: session.sub,
      reviewedAt: new Date(),
      reviewNote: parsed.data.reviewNote,
      resultingRevisionId: newRevId,
    })
    .where(eq(patches.id, patch.id));

  if (patch.authorId !== post.authorId) {
    await db.batch([
      insertRevOp,
      updatePostOp,
      updatePatchOp,
      db
        .insert(postCoauthors)
        .values({ postId: post.id, userId: patch.authorId, patchId: patch.id })
        .onConflictDoNothing(),
    ]);
  } else {
    await db.batch([insertRevOp, updatePostOp, updatePatchOp]);
  }

  await createNotification({
    userId: patch.authorId,
    actorId: session.sub,
    type: "patch_review",
    entitySlug: post.slug,
    message: `@${session.handle ?? "the author"} accepted your patch and published Edition v${nextEdition}!`,
  });

  return NextResponse.json({ ok: true, status: "accepted", editionNumber: nextEdition });
}
