import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import {
  getPublicAppUrl,
  RATE_LIMIT_POLICIES,
  renderSafeMarkdownHtml,
  updateProfileReadmeSchema,
  verifySameOriginRequest,
} from "@branchink/core";
import { getDb, isDatabaseConfigured, users } from "@branchink/db";
import { enforceWebRateLimit } from "@/lib/rate-limit";
import { getCurrentWebSession } from "@/lib/session";

export async function PUT(request: NextRequest) {
  if (!verifySameOriginRequest(request, getPublicAppUrl())) {
    return NextResponse.json({ error: "Cross-origin request denied." }, { status: 403 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Profile updates are temporarily unavailable." }, { status: 503 });
  }

  const session = await getCurrentWebSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }
  const limited = await enforceWebRateLimit(request, RATE_LIMIT_POLICIES.profileUpdate, session.sub);
  if (limited) return limited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = updateProfileReadmeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid README markdown." },
      { status: 400 }
    );
  }

  const readmeMd = parsed.data.readmeMd.trim();
  const readmeHtml = readmeMd ? renderSafeMarkdownHtml(readmeMd) : "";

  const db = getDb();
  await db
    .update(users)
    .set({
      profileReadmeMd: readmeMd,
      profileReadmeHtml: readmeHtml,
      updatedAt: new Date(),
    })
    .where(eq(users.id, session.sub));

  return NextResponse.json({
    ok: true,
    readmeMd,
    readmeHtml,
  });
}
