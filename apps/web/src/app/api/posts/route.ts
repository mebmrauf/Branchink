import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import {
  createPostSchema,
  getPublicAppUrl,
  randomTokenHex,
  RATE_LIMIT_POLICIES,
  renderSafeMarkdownHtml,
  sha256Hex,
  slugifyTitle,
  verifySameOriginRequest,
} from "@branchink/core";
import { getDb, isDatabaseConfigured, postRevisions, posts, postTags, tags } from "@branchink/db";
import { listLivingPosts } from "@/lib/posts";
import { enforceWebRateLimit } from "@/lib/rate-limit";
import { getCurrentWebSession } from "@/lib/session";

export async function GET(request: NextRequest) {
  const feedParam = request.nextUrl.searchParams.get("feed");
  const cursor = request.nextUrl.searchParams.get("cursor") ?? undefined;
  const feed = feedParam === "following" ? "following" : "all";
  const session = feed === "following" ? await getCurrentWebSession() : null;

  if (feed === "following" && !session) {
    return NextResponse.json(
      { posts: [], nextCursor: null, mode: "neon", requiresAuth: true },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  }

  const data = await listLivingPosts({
    cursor,
    feed,
    viewerUserId: session?.sub,
  });
  return NextResponse.json(data, {
    headers: {
      "Cache-Control":
        feed === "following" ? "private, no-store" : "public, s-maxage=60, stale-while-revalidate=300",
    },
  });
}

export async function POST(request: NextRequest) {
  if (!verifySameOriginRequest(request, getPublicAppUrl())) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Publishing is temporarily unavailable." },
      { status: 503 }
    );
  }

  const session = await getCurrentWebSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in to publish a living post." }, { status: 401 });
  }
  if (session.emailVerified === false) {
    return NextResponse.json({ error: "Verify your email address before publishing." }, { status: 403 });
  }
  const limited = await enforceWebRateLimit(request, RATE_LIMIT_POLICIES.postCreate, session.sub);
  if (limited) return limited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = createPostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid post payload." },
      { status: 400 }
    );
  }

  const db = getDb();
  const postId = crypto.randomUUID();
  const revisionId = crypto.randomUUID();
  const slug = `${slugifyTitle(parsed.data.title)}-${randomTokenHex(3)}`;
  const renderedHtml = renderSafeMarkdownHtml(parsed.data.contentMd);
  const contentSha256 = (await sha256Hex(parsed.data.contentMd)).slice(0, 16);

  await db.batch([
    db.insert(posts).values({
      id: postId,
      authorId: session.sub,
      slug,
      status: "published",
      visibility: parsed.data.visibility,
      currentRevisionId: revisionId,
      editionCount: 1,
      rootPostId: postId,
      freshnessStack: parsed.data.freshnessStack,
      writingSessions: parsed.data.writingSessions,
      writingMinutes: parsed.data.writingMinutes,
      snapshotCount: parsed.data.snapshotCount,
    }),
    db.insert(postRevisions).values({
      id: revisionId,
      postId,
      editionNumber: 1,
      authorId: session.sub,
      title: parsed.data.title,
      summary: parsed.data.summary,
      contentMd: parsed.data.contentMd,
      renderedHtml,
      contentSha256,
      changeNote: "Initial edition",
      isMistakeCorrection: false,
    }),
  ]);

  for (const rawTag of parsed.data.tags) {
    const [existingTag] = await db.select().from(tags).where(eq(tags.name, rawTag)).limit(1);
    const tagId = existingTag?.id ?? crypto.randomUUID();
    if (!existingTag) {
      await db.insert(tags).values({ id: tagId, name: rawTag }).onConflictDoNothing();
    }
    await db.insert(postTags).values({ postId, tagId }).onConflictDoNothing();
  }

  return NextResponse.json({ ok: true, id: postId, slug }, { status: 201 });
}
