import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, ilike, or } from "drizzle-orm";
import { getAppLimits, RATE_LIMIT_POLICIES } from "@branchink/core";
import { getDb, isDatabaseConfigured, postRevisions, posts, users } from "@branchink/db";
import { getCurrentAdminSession } from "@/lib/admin-auth";
import { enforceAdminRateLimit } from "@/lib/rate-limit";

type StatusFilter = "all" | "published" | "removed" | "draft" | "archived";
const VALID_STATUS = new Set<StatusFilter>(["all", "published", "removed", "draft", "archived"]);

export async function GET(request: NextRequest) {
  const session = await getCurrentAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  }
  const limited = await enforceAdminRateLimit(request, RATE_LIMIT_POLICIES.adminRead);
  if (limited) return limited;

  const dbUrl = process.env.ADMIN_DATABASE_URL || process.env.DATABASE_URL;
  if (!isDatabaseConfigured(dbUrl)) {
    return NextResponse.json({ posts: [] }, { headers: { "Cache-Control": "no-store" } });
  }

  const q = (request.nextUrl.searchParams.get("q") ?? "").trim();
  const rawStatus = request.nextUrl.searchParams.get("status") ?? "all";
  const statusFilter: StatusFilter = VALID_STATUS.has(rawStatus as StatusFilter)
    ? (rawStatus as StatusFilter)
    : "all";
  const limits = getAppLimits();
  const db = getDb(dbUrl);

  const clauses = [];
  if (statusFilter !== "all") {
    clauses.push(eq(posts.status, statusFilter));
  }
  if (q) {
    clauses.push(
      or(ilike(posts.slug, `%${q}%`), ilike(postRevisions.title, `%${q}%`), ilike(users.handle, `%${q}%`))
    );
  }

  const rows = await db
    .select({
      id: posts.id,
      slug: posts.slug,
      title: postRevisions.title,
      status: posts.status,
      visibility: posts.visibility,
      editionCount: posts.editionCount,
      moderationNote: posts.moderationNote,
      authorHandle: users.handle,
      authorName: users.name,
      updatedAt: posts.updatedAt,
    })
    .from(posts)
    .innerJoin(users, eq(posts.authorId, users.id))
    .leftJoin(postRevisions, eq(posts.currentRevisionId, postRevisions.id))
    .where(clauses.length > 0 ? and(...clauses) : undefined)
    .orderBy(desc(posts.updatedAt))
    .limit(limits.adminUserRows);

  return NextResponse.json(
    {
      posts: rows.map((r) => ({
        id: r.id,
        slug: r.slug,
        title: r.title ?? r.slug,
        status: r.status,
        visibility: r.visibility,
        editionCount: r.editionCount,
        moderationNote: r.moderationNote,
        authorHandle: r.authorHandle,
        authorName: r.authorName,
        updatedAt: r.updatedAt.toISOString(),
      })),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
