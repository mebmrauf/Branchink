import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, gt, isNull, ne } from "drizzle-orm";
import { getPublicAppUrl, verifySameOriginRequest } from "@branchink/core";
import { getDb, isDatabaseConfigured, userSessions } from "@branchink/db";
import { getCurrentWebSession } from "@/lib/session";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ sessions: [] });
  }
  const session = await getCurrentWebSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  const db = getDb();
  const rows = await db
    .select({
      id: userSessions.id,
      deviceLabel: userSessions.deviceLabel,
      browser: userSessions.browser,
      os: userSessions.os,
      ipHash: userSessions.ipHash,
      createdAt: userSessions.createdAt,
      lastSeenAt: userSessions.lastSeenAt,
      expiresAt: userSessions.expiresAt,
    })
    .from(userSessions)
    .where(
      and(
        eq(userSessions.userId, session.sub),
        isNull(userSessions.revokedAt),
        gt(userSessions.expiresAt, new Date())
      )
    )
    .orderBy(desc(userSessions.lastSeenAt))
    .limit(25);

  return NextResponse.json(
    {
      sessions: rows.map((row) => ({
        id: row.id,
        deviceLabel: row.deviceLabel,
        browser: row.browser,
        os: row.os,
        ipHash: row.ipHash,
        createdAt: row.createdAt.toISOString(),
        lastSeenAt: row.lastSeenAt.toISOString(),
        isCurrent: Boolean(session.sid && row.id === session.sid),
      })),
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

/**
 * Revokes all signed-in devices except the current one.
 */
export async function POST(request: NextRequest) {
  if (!verifySameOriginRequest(request, getPublicAppUrl())) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Unavailable right now." }, { status: 503 });
  }
  const session = await getCurrentWebSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  const db = getDb();
  const condition = session.sid
    ? and(
        eq(userSessions.userId, session.sub),
        isNull(userSessions.revokedAt),
        ne(userSessions.id, session.sid)
      )
    : and(eq(userSessions.userId, session.sub), isNull(userSessions.revokedAt));

  const revoked = await db
    .update(userSessions)
    .set({ revokedAt: new Date() })
    .where(condition)
    .returning({ id: userSessions.id });

  return NextResponse.json({ ok: true, revokedCount: revoked.length });
}
