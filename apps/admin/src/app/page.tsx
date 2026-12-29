import { redirect } from "next/navigation";
import { desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { getAppLimits, getPublicAppUrl } from "@branchink/core";
import { auditLogs, getDb, getOutboxStats, isDatabaseConfigured, patches, posts, reports, users } from "@branchink/db";
import { getCurrentAdminSession } from "@/lib/admin-auth";
import { ActivityLogPanel, type ActivityLogEntry } from "@/components/ActivityLogPanel";
import { AdminHeader } from "@/components/AdminHeader";
import { MaintenanceControls } from "@/components/MaintenanceControls";
import { ModerationActionButton } from "@/components/ModerationControls";

export const dynamic = "force-dynamic";

type AuditFilter = "all" | "post" | "user" | "report" | "maintenance" | "auth";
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

        <section className="rounded-2xl border border-[#222c38] bg-[#121820] p-5 sm:p-6">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#f3f4f6]">Users</h2>
              <p className="mt-0.5 text-[11px] text-[#64748b]">
                Showing up to {limits.adminUserRows} matching accounts.
              </p>
            </div>
            <form action="/" method="GET" className="flex items-center gap-2">
              <input
                type="search"
                name="q"
                defaultValue={query}
                placeholder="Search name, @handle, email"
                className="min-h-[38px] min-w-0 flex-1 rounded-xl border border-[#2a3441] bg-[#0b0f14] px-3 text-xs text-[#f3f4f6] placeholder:text-[#64748b] focus:border-[#2dd4bf] focus:outline-none sm:w-64"
              />
              <button
                type="submit"
                className="min-h-[38px] cursor-pointer rounded-xl border border-[#2a3441] bg-[#161e27] px-3.5 text-xs font-semibold text-[#f3f4f6] transition-colors hover:bg-[#1e2936]"
              >
                Search
              </button>
            </form>
          </div>
          {userRows.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#2a3441] p-6 text-center text-xs text-[#94a3b8]">
              No matching users found.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead className="border-b border-[#222c38] text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748b]">
                  <tr>
                    <th className="py-2.5 pr-3">User</th>
                    <th className="py-2.5 pr-3">Email</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1e2733]">
                  {userRows.map((user) => (
                    <tr key={user.id}>
                      <td className="py-3 pr-3">
                        <div className="font-semibold text-[#f3f4f6]">{user.name}</div>
                        <div className="font-mono text-[11px] text-[#64748b]">@{user.handle}</div>
                      </td>
                      <td className="py-3 pr-3 text-[#cbd5e1]">
                        {user.email}
                        {user.emailVerified ? (
                          <span className="ml-2 rounded-full bg-[#042f2e] px-2 py-0.5 text-[10px] font-semibold text-[#5eead4]">
                            verified
                          </span>
                        ) : null}
                      </td>
                      <td className="py-3 pr-3">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.04em] ${
                            user.status === "banned"
                              ? "border-[#9f1239] bg-[#4c0519]/50 text-[#fda4af]"
                              : user.status === "suspended"
                              ? "border-[#92400e] bg-[#451a03]/50 text-[#fcd34d]"
                              : "border-[#115e59] bg-[#042f2e]/70 text-[#5eead4]"
                          }`}
                        >
                          {user.status}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          {user.status === "active" ? (
                            <>
                              <ModerationActionButton action="suspend_user" targetId={user.id} label="Suspend" />
                              <ModerationActionButton action="ban_user" targetId={user.id} label="Ban" tone="danger" />
                            </>
                          ) : (
                            <ModerationActionButton action="activate_user" targetId={user.id} label="Restore" tone="pine" />
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <ActivityLogPanel
          entries={recentAudits}
          activeFilter={auditFilter}
          limit={limits.adminAuditRows}
          query={query}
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
