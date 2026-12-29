import { redirect } from "next/navigation";
import { desc, ilike, or, sql } from "drizzle-orm";
import { getAppLimits, getPublicAppUrl } from "@branchink/core";
import { auditLogs, getDb, getOutboxStats, isDatabaseConfigured, patches, posts, reports, users } from "@branchink/db";
import { getCurrentAdminSession } from "@/lib/admin-auth";
import { AdminHeader } from "@/components/AdminHeader";
import { MaintenanceControls } from "@/components/MaintenanceControls";
import { ModerationActionButton } from "@/components/ModerationControls";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const session = await getCurrentAdminSession();
  if (!session) redirect("/login");

  const { q = "" } = await searchParams;
  const query = q.trim();
  const dbUrl = process.env.ADMIN_DATABASE_URL || process.env.DATABASE_URL;
  const dbReady = isDatabaseConfigured(dbUrl);

  let stats = { users: 0, posts: 0, openPatches: 0, openReports: 0 };
  let outboxStats = { pending: 0, sent: 0, failed: 0 };
  let recentAudits: Array<{ id: string; action: string; actorEmail: string; reason: string; createdAt: string }> = [];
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

    const [[u], [p], [pa], [r], audits, reps, fetchedUsers, outbox] = await Promise.all([
      db.select({ count: sql<number>`count(*)::int` }).from(users),
      db.select({ count: sql<number>`count(*)::int` }).from(posts),
      db.select({ count: sql<number>`count(*)::int` }).from(patches),
      db.select({ count: sql<number>`count(*)::int` }).from(reports),
      db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(limits.adminAuditRows),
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
      reason: a.reason,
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

      <main className="bk-container space-y-6 py-[clamp(1.75rem,3vw,2.75rem)] sm:space-y-8">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#f7f5f0]">
            Moderation &amp; Security Overview
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[#9aa4ae]">
            Review reported content, monitor activity, and inspect audit history.
          </p>
        </div>

        {!dbReady ? (
          <div className="rounded-lg border border-[#78350f] bg-[#271709] px-4 py-3 text-xs leading-relaxed text-[#fde68a]">
            Database connection is currently unavailable. Live metrics and audit logs will resume automatically once connected.
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {[
            { label: "Users", value: stats.users },
            { label: "Living Posts", value: stats.posts },
            { label: "Patches", value: stats.openPatches },
            { label: "Reports", value: stats.openReports },
          ].map((card) => (
            <div key={card.label} className="rounded-xl border border-[#252e38] bg-[#171d23] p-4 sm:p-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#9aa4ae]">{card.label}</p>
              <p className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-[#f7f5f0] tabular-nums">{card.value}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-6">
          <section className="rounded-xl border border-[#252e38] bg-[#171d23] p-4 sm:p-5">
            <h2 className="mb-3 text-sm font-semibold text-[#f7f5f0]">Moderation Queue</h2>
            {openReportRows.length === 0 ? (
              <p className="text-xs text-[#7c8794]">No reports in queue.</p>
            ) : (
              <ul className="space-y-2.5 text-xs">
                {openReportRows.map((rep) => (
                  <li key={rep.id} className="rounded-lg border border-[#252e38] bg-[#101418] p-3">
                    <div className="flex flex-wrap justify-between gap-2 font-medium text-[#e7e5e0]">
                      <span className="truncate">{rep.targetType}: {rep.targetId}</span>
                      <span className="text-[#fbbf24]">{rep.status}</span>
                    </div>
                    <p className="mt-1 text-[#9aa4ae]">{rep.reason}</p>
                    {rep.status === "open" ? (
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        <ModerationActionButton action="resolve_report" targetId={rep.id} label="Mark actioned" tone="pine" />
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

          <section className="rounded-xl border border-[#252e38] bg-[#171d23] p-4 sm:p-5">
            <h2 className="mb-3 text-sm font-semibold text-[#f7f5f0]">Immutable Audit Log</h2>
            {recentAudits.length === 0 ? (
              <p className="text-xs text-[#7c8794]">
                No audit events recorded yet.
              </p>
            ) : (
              <ul className="space-y-2.5 text-xs">
                {recentAudits.map((log) => (
                  <li key={log.id} className="rounded-lg border border-[#252e38] bg-[#101418] p-3">
                    <div className="flex flex-wrap justify-between gap-1 font-mono text-[#2dd4bf]">
                      <span>{log.action}</span>
                      <span className="text-[#7c8794] tabular-nums">{new Date(log.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="mt-1 text-[#9aa4ae]">
                      {log.actorEmail}: {log.reason}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section className="rounded-xl border border-[#252e38] bg-[#171d23] p-4 sm:p-5">
          <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-sm font-semibold text-[#f7f5f0]">User Management</h2>
            <form action="/" method="GET" className="flex items-center gap-2">
              <input
                type="search"
                name="q"
                defaultValue={query}
                placeholder="Search name, @handle, or email"
                className="min-w-0 flex-1 rounded-lg border border-[#2f3a47] bg-[#101418] px-3 py-1.5 text-xs text-[#e7e5e0] placeholder:text-[#7c8794] focus:border-[#14b8a6] focus:outline-none sm:w-64"
              />
              <button
                type="submit"
                className="rounded-lg border border-[#2f3a47] bg-[#101418] px-3 py-1.5 text-xs font-medium text-[#e7e5e0] hover:bg-[#1d252e]"
              >
                Search
              </button>
            </form>
          </div>
          {userRows.length === 0 ? (
            <p className="text-xs text-[#7c8794]">No matching users found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead className="border-b border-[#252e38] text-[11px] uppercase tracking-[0.08em] text-[#7c8794]">
                  <tr>
                    <th className="py-2 pr-3 font-medium">User</th>
                    <th className="py-2 pr-3 font-medium">Email</th>
                    <th className="py-2 pr-3 font-medium">Status</th>
                    <th className="py-2 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#252e38]">
                  {userRows.map((user) => (
                    <tr key={user.id}>
                      <td className="py-2.5 pr-3">
                        <div className="font-medium text-[#e7e5e0]">{user.name}</div>
                        <div className="font-mono text-[11px] text-[#7c8794]">@{user.handle}</div>
                      </td>
                      <td className="py-2.5 pr-3 text-[#c5ccd4]">
                        {user.email}
                        {user.emailVerified ? (
                          <span className="ml-1.5 text-[10px] text-[#2dd4bf]">verified</span>
                        ) : null}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`inline-flex rounded border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] ${
                            user.status === "banned"
                              ? "border-[#7f1d1d] bg-[#2a1216] text-[#fecdd3]"
                              : user.status === "suspended"
                              ? "border-[#78350f] bg-[#271709] text-[#fde68a]"
                              : "border-[#134e4a] bg-[#0f2927] text-[#99f6e4]"
                          }`}
                        >
                          {user.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-right">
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

        <MaintenanceControls
          pendingEmails={outboxStats.pending}
          failedEmails={outboxStats.failed}
          sentEmails={outboxStats.sent}
        />

        <section className="rounded-xl border border-[#252e38] bg-[#171d23] p-4 sm:p-5">
          <h2 className="mb-3 text-sm font-semibold text-[#f7f5f0]">System Safeguards</h2>
          <div className="grid grid-cols-1 gap-2.5 text-xs text-[#c5ccd4] sm:grid-cols-2 lg:grid-cols-3">
            {[
              "Dedicated admin deployment",
              "Strict isolated sessions",
              "Independent signing keys",
              "Constant-time verification",
              "Search indexing disabled",
              "Access gate enabled for prod",
            ].map((item) => (
              <div key={item} className="flex items-center gap-2 rounded-lg border border-[#252e38] bg-[#101418] px-3 py-2.5">
                <span className="h-2 w-2 shrink-0 rounded-full bg-[#14b8a6]" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
