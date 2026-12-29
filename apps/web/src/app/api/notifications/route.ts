import { NextRequest, NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getPublicAppUrl, verifySameOriginRequest } from "@branchink/core";
import { getDb, isDatabaseConfigured, notifications } from "@branchink/db";
import { listNotificationsForUser } from "@/lib/notifications";
import { getCurrentWebSession } from "@/lib/session";

const deleteNotificationSchema = z.object({
  id: z.string().min(1).max(128),
});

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

export async function DELETE(request: NextRequest) {
  if (!verifySameOriginRequest(request, getPublicAppUrl())) {
    return NextResponse.json({ error: "Cross-origin request denied." }, { status: 403 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Unavailable right now." }, { status: 503 });
  }
  const session = await getCurrentWebSession();
  if (!session) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = deleteNotificationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid notification id." }, { status: 400 });
  }

  const db = getDb();
  const deleted = await db
    .delete(notifications)
    .where(and(eq(notifications.id, parsed.data.id), eq(notifications.userId, session.sub)))
    .returning({ id: notifications.id });

  if (deleted.length === 0) {
    return NextResponse.json({ error: "Notification not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true, id: parsed.data.id });
}
