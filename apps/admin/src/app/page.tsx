import { redirect } from "next/navigation";
import { desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { getAppLimits, getPublicAppUrl } from "@branchink/core";
import { auditLogs, getDb, getOutboxStats, isDatabaseConfigured, patches, posts, reports, users } from "@branchink/db";
import { getCurrentAdminSession } from "@/lib/admin-auth";
import { ActivityLogPanel, type ActivityLogEntry, type AuditFilter } from "@/components/ActivityLogPanel";
import { AdminHeader } from "@/components/AdminHeader";
import { AdminUsersPanel } from "@/components/AdminUsersPanel";
import { MaintenanceControls } from "@/components/MaintenanceControls";
import { ModerationActionButton } from "@/components/ModerationControls";

export const dynamic = "force-dynamic";

const VALID_AUDIT_FILTERS = new Set<AuditFilter>(["all", "post", "user", "report", "maintenance", "auth"]);

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; audit?: string }>;
}) {
  const session = await getCurrentAdminSession();
  if (!session) redirect("/login");

  const { q = "", audit: rawAudit = "all" } = await searchParams;
  const query = q.trim();
  const auditFilter: AuditFilter = VALID_AUDIT_FILTERS.has(rawAudit as AuditFilter)
    ? (rawAudit as AuditFilter)
    : "all";

  const dbUrl = process.env.ADMIN_DATABASE_URL || process.env.DATABASE_URL;
  const dbReady = isDatabaseConfigured(dbUrl);

  let stats = { users: 0, posts: 0, openPatches: 0, openReports: 0 };
  let outboxStats = { pending: 0, sent: 0, failed: 0 };
  let recentAudits: ActivityLogEntry[] = [];
  let openReportRows: Array<{ id: string; targetType: string; targetId: string; reason: string; status: string }> = [];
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

    const [[u], [p], [pa], [r], audits, reps, fetchedUsers, outbox] = await Promise.all([
      db.select({ count: sql<number>`count(*)::int` }).from(users),
      db.select({ count: sql<number>`count(*)::int` }).from(posts),
      db.select({ count: sql<number>`count(*)::int` }).from(patches),
      db.select({ count: sql<number>`count(*)::int` }).from(reports),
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
      getOutboxStats(dbUrl),
    ]);

    // Resolve human-readable target labels (slug / @handle) in one bounded batch.
    const postTargetIds = Array.from(
      new Set(audits.filter((a) => a.targetType === "post").map((a) => a.targetId))
    );
    const userTargetIds = Array.from(
      new Set(audits.filter((a) => a.targetType === "user").map((a) => a.targetId))
    );
    const [targetPosts, targetUsers] = await Promise.all([
      postTargetIds.length > 0
        ? db
            .select({ id: posts.id, slug: posts.slug })
            .from(posts)
            .where(inArray(posts.id, postTargetIds))
            .limit(limits.adminAuditRows)
        : Promise.resolve([]),
      userTargetIds.length > 0
        ? db
            .select({ id: users.id, handle: users.handle })
            .from(users)
            .where(inArray(users.id, userTargetIds))
            .limit(limits.adminAuditRows)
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
    openReportRows = reps.map((rep) => ({
      id: rep.id,
      targetType: rep.targetType,
      targetId: rep.targetId,
      reason: rep.reason,
      status: rep.status,
    }));
    userRows = fetchedUsers;
  }

  return (
    <div className="min-h-screen">
      <AdminHeader email={session.email} publicSiteUrl={publicSiteUrl} />

      <main className="bk-container space-y-6 py-[clamp(1.75rem,3vw,2.75rem)] sm:space-y-7">
        <div>
          <h1 className="bk-heading text-2xl sm:text-3xl font-bold text-[#f3f4f6]">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#94a3b8]">
            Manage reports, users, activity logs, and queued emails.
          </p>
        </div>

        {!dbReady ? (
          <div className="rounded-xl border border-[#92400e] bg-[#451a03]/40 px-4 py-3 text-xs leading-relaxed text-[#fcd34d]">
            Database connection is temporarily unavailable.
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-3.5 sm:gap-4 lg:grid-cols-4">
          {[
            { label: "Users", value: stats.users },
            { label: "Posts", value: stats.posts },
            { label: "Edits", value: stats.openPatches },
            { label: "Reports", value: stats.openReports },
          ].map((card) => (
            <div
              key={card.label}
              className="rounded-2xl border border-[#222c38] bg-[#121820] p-5"
            >
              <p className="text-xs font-medium text-[#94a3b8]">{card.label}</p>
              <p className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-[#f3f4f6] tabular-nums">
                {card.value}
              </p>
            </div>
          ))}
        </div>

        <section className="rounded-2xl border border-[#222c38] bg-[#121820] p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#f3f4f6]">Moderation Queue</h2>
            <span className="font-mono text-[11px] text-[#64748b] tabular-nums">
              Latest {limits.adminReportRows}
            </span>
          </div>
          {openReportRows.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#2a3441] p-6 text-center text-xs text-[#94a3b8]">
              No reports right now.
            </p>
          ) : (
            <ul className="space-y-2.5 text-xs">
              {openReportRows.map((rep) => (
                <li key={rep.id} className="rounded-xl border border-[#222c38] bg-[#0b0f14] p-3.5">
                  <div className="flex flex-wrap justify-between gap-2 font-semibold text-[#f3f4f6]">
                    <span className="truncate">{rep.targetType}: {rep.targetId}</span>
                    <span className="rounded-full border border-[#92400e] bg-[#451a03]/50 px-2 py-0.5 text-[10px] uppercase text-[#fcd34d]">
                      {rep.status}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[#94a3b8]">{rep.reason}</p>
                  {rep.status === "open" ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <ModerationActionButton action="resolve_report" targetId={rep.id} label="Actioned" tone="pine" />
                      <ModerationActionButton action="dismiss_report" targetId={rep.id} label="Dismiss" />
                      {rep.targetType === "post" ? (
                        <ModerationActionButton action="remove_post" targetId={rep.targetId} label="Remove post" tone="danger" />
                      ) : null}
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        <AdminUsersPanel
          initialUsers={userRows}
          initialQuery={query}
          limit={limits.adminUserRows}
        />

        <ActivityLogPanel
          initialEntries={recentAudits}
          initialFilter={auditFilter}
          limit={limits.adminAuditRows}
          publicSiteUrl={publicSiteUrl}
        />

        <MaintenanceControls
          pendingEmails={outboxStats.pending}
          failedEmails={outboxStats.failed}
          sentEmails={outboxStats.sent}
        />
      </main>
    </div>
  );
}
