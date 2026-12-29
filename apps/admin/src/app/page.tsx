import { redirect } from "next/navigation";
import { desc, sql } from "drizzle-orm";
import { auditLogs, getDb, isDatabaseConfigured, patches, posts, reports, users } from "@branchink/db";
import { getCurrentAdminSession } from "@/lib/admin-auth";
import { AdminHeader } from "@/components/AdminHeader";
import { ModerationActionButton } from "@/components/ModerationControls";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const session = await getCurrentAdminSession();
  if (!session) redirect("/login");

  const dbUrl = process.env.ADMIN_DATABASE_URL || process.env.DATABASE_URL;
  const dbReady = isDatabaseConfigured(dbUrl);

  let stats = { users: 0, posts: 0, openPatches: 0, openReports: 0 };
  let recentAudits: Array<{ id: string; action: string; actorEmail: string; reason: string; createdAt: string }> = [];
  let openReportRows: Array<{ id: string; targetType: string; targetId: string; reason: string; status: string }> = [];

  if (dbReady) {
    const db = getDb(dbUrl);
    const [[u], [p], [pa], [r], audits, reps] = await Promise.all([
      db.select({ count: sql<number>`count(*)::int` }).from(users),
      db.select({ count: sql<number>`count(*)::int` }).from(posts),
      db.select({ count: sql<number>`count(*)::int` }).from(patches),
      db.select({ count: sql<number>`count(*)::int` }).from(reports),
      db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(10),
      db.select().from(reports).orderBy(desc(reports.createdAt)).limit(10),
    ]);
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
  }

  return (
    <div className="min-h-screen">
      <AdminHeader email={session.email} />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:space-y-8 sm:px-6 sm:py-10 lg:px-8">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#f7f5f0]">
            Moderation &amp; Security Overview
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[#9aa4ae]">
            Isolated origin: <code className="font-mono text-[#2dd4bf]">admin.localhost:3000</code> (production:{" "}
            <code className="font-mono text-[#2dd4bf]">admin.branchink.bmrauf.me</code>).
          </p>
        </div>

        {!dbReady ? (
          <div className="rounded-lg border border-[#78350f] bg-[#271709] px-4 py-3 text-xs leading-relaxed text-[#fde68a]">
            <strong>Neon DB not connected yet.</strong> Add <code className="font-mono">DATABASE_URL</code> (and optionally{" "}
            <code className="font-mono">ADMIN_DATABASE_URL</code>) to <code className="font-mono">.env</code> and run{" "}
            <code className="font-mono">npm run db:push</code> to load live metrics, reports, and audit logs.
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
                Audit events appear here automatically once Neon is connected.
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
          <h2 className="mb-3 text-sm font-semibold text-[#f7f5f0]">Active Security Controls</h2>
          <div className="grid grid-cols-1 gap-2.5 text-xs text-[#c5ccd4] sm:grid-cols-2 lg:grid-cols-3">
            {[
              "Separate Next.js Worker deployment",
              "Host-only SameSite=Strict cookie",
              "Separate ADMIN_SESSION_SECRET",
              "Constant-time credential verification",
              "Search indexing disabled (noindex)",
              "Cloudflare Zero Trust Access ready",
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
