import { NextRequest, NextResponse } from "next/server";
import { desc, inArray } from "drizzle-orm";
import { getAppLimits, RATE_LIMIT_POLICIES } from "@branchink/core";
import { getDb, isDatabaseConfigured, posts, reports, users } from "@branchink/db";
import { getCurrentAdminSession } from "@/lib/admin-auth";
import { enforceAdminRateLimit } from "@/lib/rate-limit";

export async function GET(request: NextRequest) {
  const session = await getCurrentAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  }
  const limited = await enforceAdminRateLimit(request, RATE_LIMIT_POLICIES.adminRead);
  if (limited) return limited;

  const dbUrl = process.env.ADMIN_DATABASE_URL || process.env.DATABASE_URL;
  if (!isDatabaseConfigured(dbUrl)) {
    return NextResponse.json({ reports: [] }, { headers: { "Cache-Control": "no-store" } });
  }

  const limits = getAppLimits();
  const db = getDb(dbUrl);
  const reps = await db.select().from(reports).orderBy(desc(reports.createdAt)).limit(limits.adminReportRows);

  const postIds = Array.from(new Set(reps.filter((r) => r.targetType === "post").map((r) => r.targetId)));
  const userIds = Array.from(new Set(reps.filter((r) => r.targetType === "user").map((r) => r.targetId)));

  const [targetPosts, targetUsers] = await Promise.all([
    postIds.length > 0
      ? db.select({ id: posts.id, slug: posts.slug }).from(posts).where(inArray(posts.id, postIds)).limit(limits.adminReportRows)
      : Promise.resolve([]),
    userIds.length > 0
      ? db.select({ id: users.id, handle: users.handle }).from(users).where(inArray(users.id, userIds)).limit(limits.adminReportRows)
      : Promise.resolve([]),
  ]);

  const postSlugMap = new Map(targetPosts.map((p) => [p.id, p.slug]));
  const userHandleMap = new Map(targetUsers.map((u) => [u.id, u.handle]));

  return NextResponse.json(
    {
      reports: reps.map((rep) => ({
        id: rep.id,
        targetType: rep.targetType,
        targetId: rep.targetId,
        targetLabel:
          rep.targetType === "post"
            ? postSlugMap.get(rep.targetId) ?? null
            : rep.targetType === "user"
            ? userHandleMap.get(rep.targetId) ?? null
            : null,
        reason: rep.reason,
        details: rep.details,
        status: rep.status,
        resolutionNote: rep.resolutionNote,
        createdAt: rep.createdAt.toISOString(),
      })),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
