import { NextRequest, NextResponse } from "next/server";
import { desc, eq, ilike, inArray, or } from "drizzle-orm";
import { getAppLimits, RATE_LIMIT_POLICIES } from "@branchink/core";
import { auditLogs, getDb, isDatabaseConfigured, posts, users } from "@branchink/db";
import { getCurrentAdminSession } from "@/lib/admin-auth";
import { enforceAdminRateLimit } from "@/lib/rate-limit";

type AuditFilter = "all" | "post" | "user" | "report" | "maintenance" | "auth";
const VALID = new Set<AuditFilter>(["all", "post", "user", "report", "maintenance", "auth"]);

export async function GET(request: NextRequest) {
  const session = await getCurrentAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  }
  const limited = await enforceAdminRateLimit(request, RATE_LIMIT_POLICIES.adminRead);
  if (limited) return limited;

  const raw = request.nextUrl.searchParams.get("filter") ?? "all";
  const filter: AuditFilter = VALID.has(raw as AuditFilter) ? (raw as AuditFilter) : "all";
  const dbUrl = process.env.ADMIN_DATABASE_URL || process.env.DATABASE_URL;
  if (!isDatabaseConfigured(dbUrl)) {
    return NextResponse.json({ entries: [] }, { headers: { "Cache-Control": "no-store" } });
  }

  const limits = getAppLimits();
  const db = getDb(dbUrl);
  const where =
    filter === "post"
      ? eq(auditLogs.targetType, "post")
      : filter === "user"
      ? eq(auditLogs.targetType, "user")
      : filter === "report"
      ? eq(auditLogs.targetType, "report")
      : filter === "maintenance"
      ? ilike(auditLogs.action, "maintenance.%")
      : filter === "auth"
      ? or(ilike(auditLogs.action, "%login%"), ilike(auditLogs.action, "auth.%"))
      : undefined;

  const audits = await db
    .select()
    .from(auditLogs)
    .where(where)
    .orderBy(desc(auditLogs.createdAt))
    .limit(limits.adminAuditRows);

  const postIds = Array.from(new Set(audits.filter((a) => a.targetType === "post").map((a) => a.targetId)));
  const userIds = Array.from(new Set(audits.filter((a) => a.targetType === "user").map((a) => a.targetId)));

  const [targetPosts, targetUsers] = await Promise.all([
    postIds.length > 0
      ? db.select({ id: posts.id, slug: posts.slug }).from(posts).where(inArray(posts.id, postIds)).limit(limits.adminAuditRows)
      : Promise.resolve([]),
    userIds.length > 0
      ? db.select({ id: users.id, handle: users.handle }).from(users).where(inArray(users.id, userIds)).limit(limits.adminAuditRows)
      : Promise.resolve([]),
  ]);

  const postSlugMap = new Map(targetPosts.map((tp) => [tp.id, tp.slug]));
  const userHandleMap = new Map(targetUsers.map((tu) => [tu.id, tu.handle]));

  return NextResponse.json(
    {
      entries: audits.map((a) => ({
        id: a.id,
        action: a.action,
        actorEmail: a.actorEmail,
        targetType: a.targetType,
        targetId: a.targetId,
        targetLabel:
          a.targetType === "post"
            ? postSlugMap.get(a.targetId) ?? null
            : a.targetType === "user"
            ? userHandleMap.get(a.targetId) ?? null
            : null,
        reason: a.reason,
        ipHash: a.ipHash,
        createdAt: a.createdAt.toISOString(),
      })),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
