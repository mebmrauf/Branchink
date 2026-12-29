import { NextRequest, NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { getPublicAppUrl, verifySameOriginRequest } from "@branchink/core";
import { getDb, isDatabaseConfigured, notifications } from "@branchink/db";
import { listNotificationsForUser } from "@/lib/notifications";
import { getCurrentWebSession } from "@/lib/session";

export async function GET() {
  const session = await getCurrentWebSession();
  if (!session) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const items = await listNotificationsForUser(session.sub);
  return NextResponse.json({ notifications: items }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: NextRequest) {
  if (!verifySameOriginRequest(request, getPublicAppUrl())) {
    return NextResponse.json({ error: "Cross-origin request denied." }, { status: 403 });
  }
  if (!isDatabaseConfigured()) return NextResponse.json({ ok: true });
  const session = await getCurrentWebSession();
  if (!session) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const db = getDb();
  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.userId, session.sub), isNull(notifications.readAt)));
  return NextResponse.json({ ok: true });
}
