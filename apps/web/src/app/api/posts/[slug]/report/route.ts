import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getPublicAppUrl, RATE_LIMIT_POLICIES, verifySameOriginRequest } from "@branchink/core";
import { getDb, isDatabaseConfigured, posts, reports } from "@branchink/db";
import { enforceWebRateLimit } from "@/lib/rate-limit";
import { getCurrentWebSession } from "@/lib/session";

const reportPostSchema = z.object({
  reason: z.string().trim().min(5, "Share a short reason for this report.").max(280),
  details: z.string().trim().max(800).default(""),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  if (!verifySameOriginRequest(request, getPublicAppUrl())) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Reporting is temporarily unavailable." }, { status: 503 });
  }

  const session = await getCurrentWebSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in to submit a report." }, { status: 401 });
  }
  if (session.emailVerified === false) {
    return NextResponse.json({ error: "Verify your email address before submitting reports." }, { status: 403 });
  }
  const limited = await enforceWebRateLimit(request, RATE_LIMIT_POLICIES.reportSubmit, session.sub);
  if (limited) return limited;

  const { slug } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = reportPostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid report payload." },
      { status: 400 }
    );
  }

  const db = getDb();
  const [post] = await db.select({ id: posts.id }).from(posts).where(eq(posts.slug, slug)).limit(1);
  if (!post) return NextResponse.json({ error: "Post not found." }, { status: 404 });

  await db.insert(reports).values({
    id: crypto.randomUUID(),
    reporterId: session.sub,
    targetType: "post",
    targetId: post.id,
    reason: parsed.data.reason,
    details: parsed.data.details,
    status: "open",
  });

  return NextResponse.json({ ok: true, message: "Report sent to the moderation queue." }, { status: 201 });
}
