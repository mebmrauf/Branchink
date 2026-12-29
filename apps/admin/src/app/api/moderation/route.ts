import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { RATE_LIMIT_POLICIES, sha256Hex, verifySameOriginRequest } from "@branchink/core";
import { auditLogs, getDb, isDatabaseConfigured, notifications, posts, reports, users } from "@branchink/db";
import { getCurrentAdminSession } from "@/lib/admin-auth";
import { enforceAdminRateLimit } from "@/lib/rate-limit";

const moderationActionSchema = z.object({
  action: z.enum([
    "remove_post",
    "restore_post",
    "suspend_user",
    "ban_user",
    "activate_user",
    "resolve_report",
    "dismiss_report",
  ]),
  targetId: z.string().min(1).max(128),
  reason: z.string().trim().min(3, "Provide clear feedback (at least 3 characters).").max(280),
});

export async function POST(request: NextRequest) {
  if (!verifySameOriginRequest(request, process.env.NEXT_PUBLIC_ADMIN_URL)) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }
  const session = await getCurrentAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  }
  const limited = await enforceAdminRateLimit(request, RATE_LIMIT_POLICIES.adminModeration);
  if (limited) return limited;

  const dbUrl = process.env.ADMIN_DATABASE_URL || process.env.DATABASE_URL;
  if (!isDatabaseConfigured(dbUrl)) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = moderationActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid moderation action." },
      { status: 400 }
    );
  }

  const db = getDb(dbUrl);
  const { action, targetId, reason } = parsed.data;
  let targetType = "post";

  switch (action) {
    case "remove_post": {
      const [post] = await db
        .update(posts)
        .set({ status: "removed", moderationNote: reason, updatedAt: new Date() })
        .where(eq(posts.id, targetId))
        .returning({ authorId: posts.authorId, slug: posts.slug });
      if (post) {
        await db.insert(notifications).values({
          id: crypto.randomUUID(),
          userId: post.authorId,
          actorId: post.authorId,
          type: "moderation",
          entitySlug: post.slug,
          message: `Your post was removed by a moderator: ${reason}`,
        });
      }
      targetType = "post";
      break;
    }
    case "restore_post": {
      const [post] = await db
        .update(posts)
        .set({ status: "published", moderationNote: null, updatedAt: new Date() })
        .where(eq(posts.id, targetId))
        .returning({ authorId: posts.authorId, slug: posts.slug });
      if (post) {
        await db.insert(notifications).values({
          id: crypto.randomUUID(),
          userId: post.authorId,
          actorId: post.authorId,
          type: "moderation",
          entitySlug: post.slug,
          message: `Your post was restored by a moderator: ${reason}`,
        });
      }
      targetType = "post";
      break;
    }
    case "suspend_user":
      await db
        .update(users)
        .set({ status: "suspended", moderationNote: reason, updatedAt: new Date() })
        .where(eq(users.id, targetId));
      targetType = "user";
      break;
    case "ban_user":
      await db
        .update(users)
        .set({ status: "banned", moderationNote: reason, updatedAt: new Date() })
        .where(eq(users.id, targetId));
      targetType = "user";
      break;
    case "activate_user":
      await db
        .update(users)
        .set({ status: "active", moderationNote: null, updatedAt: new Date() })
        .where(eq(users.id, targetId));
      targetType = "user";
      break;
    case "resolve_report":
      await db
        .update(reports)
        .set({ status: "actioned", assignedTo: session.email, resolutionNote: reason, resolvedAt: new Date() })
        .where(eq(reports.id, targetId));
      targetType = "report";
      break;
    case "dismiss_report":
      await db
        .update(reports)
        .set({ status: "dismissed", assignedTo: session.email, resolutionNote: reason, resolvedAt: new Date() })
        .where(eq(reports.id, targetId));
      targetType = "report";
      break;
  }

  const ipHash = await sha256Hex(request.headers.get("cf-connecting-ip") ?? "unknown");
  await db.insert(auditLogs).values({
    id: crypto.randomUUID(),
    actorId: session.sub,
    actorEmail: session.email,
    surface: "admin",
    action: `moderation.${action}`,
    targetType,
    targetId,
    reason,
    ipHash: ipHash.slice(0, 16),
  });

  return NextResponse.json({ ok: true, action, targetId });
}
