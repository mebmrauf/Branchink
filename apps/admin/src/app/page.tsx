import { redirect } from "next/navigation";
import { desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { getAppLimits, getPublicAppUrl } from "@branchink/core";
import {
  auditLogs,
  getDb,
  getOutboxStats,
  isDatabaseConfigured,
  patches,
  postRevisions,
  posts,
  reports,
  users,
} from "@branchink/db";
import { getCurrentAdminSession } from "@/lib/admin-auth";
import type { ActivityLogEntry, AuditFilter } from "@/components/ActivityLogPanel";
import { AdminDashboardShell, type AdminTab } from "@/components/AdminDashboardShell";
import { AdminHeader } from "@/components/AdminHeader";
import type { AdminReportRow } from "@/components/AdminModerationPanel";
import type { AdminPostRow } from "@/components/AdminPostsPanel";

export const dynamic = "force-dynamic";

const VALID_AUDIT_FILTERS = new Set<AuditFilter>(["all", "post", "user", "report", "maintenance", "auth"]);
const VALID_TABS = new Set<AdminTab>([
  "overview",
  "moderation",
  "users",
  "posts",
  "activity",
  "maintenance",
  "security",
]);

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; audit?: string; tab?: string }>;
}) {
  const session = await getCurrentAdminSession();
  if (!session) redirect("/login");

  const { q = "", audit: rawAudit = "all", tab: rawTab = "overview" } = await searchParams;
  const query = q.trim();
  const auditFilter: AuditFilter = VALID_AUDIT_FILTERS.has(rawAudit as AuditFilter)
    ? (rawAudit as AuditFilter)
    : "all";
  const initialTab: AdminTab = VALID_TABS.has(rawTab as AdminTab) ? (rawTab as AdminTab) : "overview";

  const dbUrl = process.env.ADMIN_DATABASE_URL || process.env.DATABASE_URL;
  const dbReady = isDatabaseConfigured(dbUrl);

  let stats = { users: 0, posts: 0, openPatches: 0, openReports: 0 };
  let outboxStats = { pending: 0, sent: 0, failed: 0 };
  let recentAudits: ActivityLogEntry[] = [];
  let reportRows: AdminReportRow[] = [];
  let postRows: AdminPostRow[] = [];
  let userRows: Array<{
    id: string;
    name: string;
    handle: string;
    email: string;
    status: "active" | "suspended" | "banned";
    role: string;
    emailVerified: boolean;
  }> = [];

  const limits = getAppLimits();
  const publicSiteUrl = getPublicAppUrl();
  if (dbReady) {
    const db = getDb(dbUrl);
    const userWhere = query
      ? or(
          ilike(users.email, `%${query}%`),
          ilike(users.handle, `%${query}%`),
          ilike(users.name, `%${query}%`)
        )
      : undefined;

    const auditWhere =
      auditFilter === "post"
        ? eq(auditLogs.targetType, "post")
        : auditFilter === "user"
        ? eq(auditLogs.targetType, "user")
        : auditFilter === "report"
        ? eq(auditLogs.targetType, "report")
        : auditFilter === "maintenance"
        ? ilike(auditLogs.action, "maintenance.%")
        : auditFilter === "auth"
        ? or(ilike(auditLogs.action, "%login%"), ilike(auditLogs.action, "auth.%"))
        : undefined;

    const [[u], [p], [pa], [r], audits, reps, fetchedUsers, fetchedPosts, outbox] = await Promise.all([
      db.select({ count: sql<number>`count(*)::int` }).from(users),
      db.select({ count: sql<number>`count(*)::int` }).from(posts),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(patches)
        .where(eq(patches.status, "open")),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(reports)
        .where(eq(reports.status, "open")),
      db
        .select()
        .from(auditLogs)
        .where(auditWhere)
        .orderBy(desc(auditLogs.createdAt))
        .limit(limits.adminAuditRows),
      db.select().from(reports).orderBy(desc(reports.createdAt)).limit(limits.adminReportRows),
      db
        .select({
          id: users.id,
          name: users.name,
          handle: users.handle,
          email: users.email,
          status: users.status,
          role: users.role,
          emailVerified: users.emailVerified,
        })
        .from(users)
        .where(userWhere)
        .orderBy(desc(users.createdAt))
        .limit(limits.adminUserRows),
      db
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
        .orderBy(desc(posts.updatedAt))
        .limit(limits.adminUserRows),
      getOutboxStats(dbUrl),
    ]);

    const postTargetIds = Array.from(
      new Set([
        ...audits.filter((a) => a.targetType === "post").map((a) => a.targetId),
        ...reps.filter((rep) => rep.targetType === "post").map((rep) => rep.targetId),
      ])
    );
    const userTargetIds = Array.from(
      new Set([
        ...audits.filter((a) => a.targetType === "user").map((a) => a.targetId),
        ...reps.filter((rep) => rep.targetType === "user").map((rep) => rep.targetId),
      ])
    );
    const [targetPosts, targetUsers] = await Promise.all([
      postTargetIds.length > 0
        ? db
            .select({ id: posts.id, slug: posts.slug })
            .from(posts)
            .where(inArray(posts.id, postTargetIds))
            .limit(limits.adminAuditRows + limits.adminReportRows)
        : Promise.resolve([]),
      userTargetIds.length > 0
        ? db
            .select({ id: users.id, handle: users.handle })
            .from(users)
            .where(inArray(users.id, userTargetIds))
            .limit(limits.adminAuditRows + limits.adminReportRows)
        : Promise.resolve([]),
    ]);
    const postSlugMap = new Map(targetPosts.map((tp) => [tp.id, tp.slug]));
    const userHandleMap = new Map(targetUsers.map((tu) => [tu.id, tu.handle]));

    outboxStats = outbox;
    stats = {
      users: u?.count ?? 0,
      posts: p?.count ?? 0,
      openPatches: pa?.count ?? 0,
      openReports: r?.count ?? 0,
    };
    recentAudits = audits.map((a) => ({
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
    }));
    reportRows = reps.map((rep) => ({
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
    }));
    postRows = fetchedPosts.map((post) => ({
      id: post.id,
      slug: post.slug,
      title: post.title ?? post.slug,
      status: post.status,
      visibility: post.visibility,
      editionCount: post.editionCount,
      moderationNote: post.moderationNote,
      authorHandle: post.authorHandle,
      authorName: post.authorName,
      updatedAt: post.updatedAt.toISOString(),
    }));
    userRows = fetchedUsers;
  }

  const currentYear = new Date().getUTCFullYear();

  return (
    <div className="flex min-h-screen flex-col">
      <AdminHeader email={session.email} publicSiteUrl={publicSiteUrl} />

      <main className="bk-container flex-1 space-y-6 py-[clamp(1.75rem,3vw,2.5rem)]">
        <div>
          <h1 className="bk-heading text-2xl sm:text-3xl font-bold text-[#111827] dark:text-[#f3f4f6]">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#6b7280] dark:text-[#94a3b8]">
            Manage moderation, accounts, posts, activity logs, maintenance, and console security.
          </p>
        </div>

        {!dbReady ? (
          <div className="rounded-xl border border-[#fde68a] bg-[#fffbeb] px-4 py-3 text-xs leading-relaxed text-[#92400e] dark:border-[#92400e] dark:bg-[#451a03]/40 dark:text-[#fcd34d]">
            Database connection is temporarily unavailable.
          </div>
        ) : null}

        <AdminDashboardShell
          initialTab={initialTab}
          stats={stats}
          outboxStats={outboxStats}
          reports={reportRows}
          users={userRows}
          posts={postRows}
          audits={recentAudits}
          userQuery={query}
          auditFilter={auditFilter}
          limits={{
            adminReportRows: limits.adminReportRows,
            adminUserRows: limits.adminUserRows,
            adminAuditRows: limits.adminAuditRows,
          }}
          publicSiteUrl={publicSiteUrl}
        />
      </main>

      <footer className="hidden md:block border-t border-[#e5e7eb] py-5 text-center text-xs text-[#6b7280] dark:border-[#222c38] dark:text-[#64748b]">
        © {currentYear} BranchInk Admin
      </footer>
    </div>
  );
}
