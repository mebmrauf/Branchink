import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { getAppLimits, type NotificationDTO } from "@branchink/core";
import { getDb, isDatabaseConfigured, notifications, users } from "@branchink/db";

export async function createNotification(params: {
  userId: string;
  actorId: string;
  type: NotificationDTO["type"];
  entitySlug: string | null;
  message: string;
}): Promise<void> {
  if (!isDatabaseConfigured() || params.userId === params.actorId) return;
  try {
    const db = getDb();
    await db.insert(notifications).values({
      id: crypto.randomUUID(),
      userId: params.userId,
      actorId: params.actorId,
      type: params.type,
      entitySlug: params.entitySlug,
      message: params.message.slice(0, 240),
    });
  } catch {
    // Non-blocking best-effort notification insert.
  }
}

export async function getUnreadNotificationCount(userId: string): Promise<number> {
  if (!isDatabaseConfigured()) return 0;
  try {
    const db = getDb();
    const [row] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(notifications)
      .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
    return row?.count ?? 0;
  } catch {
    return 0;
  }
}

export async function listNotificationsForUser(userId: string): Promise<NotificationDTO[]> {
  if (!isDatabaseConfigured()) return [];
  const db = getDb();
  const rows = await db
    .select({
      n: notifications,
      actorHandle: users.handle,
      actorName: users.name,
    })
    .from(notifications)
    .innerJoin(users, eq(notifications.actorId, users.id))
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt))
    .limit(getAppLimits().notificationsLimit);

  return rows.map((r) => ({
    id: r.n.id,
    type: r.n.type as NotificationDTO["type"],
    actorHandle: r.actorHandle,
    actorName: r.actorName,
    entitySlug: r.n.entitySlug,
    message: r.n.message,
    read: Boolean(r.n.readAt),
    createdAt: r.n.createdAt.toISOString(),
  }));
}
