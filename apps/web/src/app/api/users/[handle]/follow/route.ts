import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getPublicAppUrl, RATE_LIMIT_POLICIES, verifySameOriginRequest } from "@branchink/core";
import { follows, getDb, isDatabaseConfigured, users } from "@branchink/db";
import { createNotification } from "@/lib/notifications";
import { enforceWebRateLimit } from "@/lib/rate-limit";
import { getCurrentWebSession } from "@/lib/session";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ handle: string }> }
) {
  if (!verifySameOriginRequest(request, getPublicAppUrl())) {
    return NextResponse.json({ error: "Cross-origin request denied." }, { status: 403 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Follows are temporarily unavailable." }, { status: 503 });
  }
  const session = await getCurrentWebSession();
  if (!session) return NextResponse.json({ error: "Sign in to follow authors." }, { status: 401 });
  const limited = await enforceWebRateLimit(request, RATE_LIMIT_POLICIES.followToggle, session.sub);
  if (limited) return limited;

  const { handle } = await context.params;
  const db = getDb();
  const [target] = await db
    .select({ id: users.id, handle: users.handle })
    .from(users)
    .where(eq(users.handle, handle.trim().toLowerCase()))
    .limit(1);
  if (!target) return NextResponse.json({ error: "Author not found." }, { status: 404 });
  if (target.id === session.sub) {
    return NextResponse.json({ error: "You cannot follow yourself." }, { status: 400 });
  }

  const [existing] = await db
    .select()
    .from(follows)
    .where(and(eq(follows.followerId, session.sub), eq(follows.followingId, target.id)))
    .limit(1);

  if (existing) {
    await db
      .delete(follows)
      .where(and(eq(follows.followerId, session.sub), eq(follows.followingId, target.id)));
    return NextResponse.json({ ok: true, following: false });
  }

  const inserted = await db
    .insert(follows)
    .values({ followerId: session.sub, followingId: target.id })
    .onConflictDoNothing()
    .returning({ followerId: follows.followerId });

  if (inserted.length > 0) {
    await createNotification({
      userId: target.id,
      actorId: session.sub,
      type: "follow",
      entitySlug: null,
      message: `@${session.handle ?? "someone"} started following you.`,
    });
  }

  return NextResponse.json({ ok: true, following: true });
}
