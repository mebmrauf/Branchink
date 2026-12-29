import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import {
  getAppLimits,
  sendWebPushNotification,
  type NotificationDTO,
  type VapidConfig,
} from "@branchink/core";
import { getDb, isDatabaseConfigured, notifications, pushSubscriptions, users } from "@branchink/db";

function getVapidConfig(): VapidConfig | null {
  const publicKey =
    process.env.VAPID_PUBLIC_KEY?.trim() ||
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() ||
    "";
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim() || "";
  const subject = process.env.VAPID_SUBJECT?.trim() || "mailto:no-reply@bmrauf.me";
  if (!publicKey || !privateKey) return null;
  return { publicKey, privateKey, subject };
}

function runInBackground(task: Promise<void>) {
  try {
    const ctx = getCloudflareContext();
    if (ctx?.ctx?.waitUntil) {
      ctx.ctx.waitUntil(task);
      return;
    }
  } catch {
    // Running outside Cloudflare Workers (e.g. local next dev).
  }
  void task.catch(() => {});
}

export async function dispatchPushToUser(params: {
  userId: string;
  title?: string;
  body: string;
  url: string;
}): Promise<void> {
  const vapid = getVapidConfig();
  if (!vapid || !isDatabaseConfigured()) return;

  try {
    const db = getDb();
    const subs = await db
      .select({
        id: pushSubscriptions.id,
        endpoint: pushSubscriptions.endpoint,
        p256dh: pushSubscriptions.p256dh,
        auth: pushSubscriptions.auth,
      })
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.userId, params.userId))
      .limit(10);

    if (subs.length === 0) return;

    const payload = {
      title: params.title ?? "BranchInk",
      body: params.body.slice(0, 180),
      url: params.url.startsWith("/") ? params.url : "/notifications",
    };

    const expiredIds: string[] = [];
    await Promise.allSettled(
      subs.map(async (sub) => {
        try {
          const result = await sendWebPushNotification(sub, payload, vapid);
          if (result.expired) expiredIds.push(sub.id);
        } catch {
          // Ignore transient push gateway failures.
        }
      })
    );

    if (expiredIds.length > 0) {
      await db.delete(pushSubscriptions).where(inArray(pushSubscriptions.id, expiredIds));
    }
  } catch {
    // Non-blocking best-effort push delivery.
  }
}

export async function createNotification(params: {
  userId: string;
  actorId: string;
  type: NotificationDTO["type"];
  entitySlug: string | null;
  message: string;
}): Promise<void> {
  if (!isDatabaseConfigured() || params.userId === params.actorId) return;
  const trimmed = params.message.slice(0, 240);
  try {
    const db = getDb();
    await db.insert(notifications).values({
      id: crypto.randomUUID(),
      userId: params.userId,
      actorId: params.actorId,
      type: params.type,
      entitySlug: params.entitySlug,
      message: trimmed,
    });

    const targetUrl = params.entitySlug ? `/posts/${params.entitySlug}` : "/notifications";
    runInBackground(
      dispatchPushToUser({
        userId: params.userId,
        title: "BranchInk",
        body: trimmed,
        url: targetUrl,
      })
    );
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
