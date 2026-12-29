import { redirect } from "next/navigation";
import { desc, sql } from "drizzle-orm";
import { auditLogs, getDb, isDatabaseConfigured, patches, posts, reports, users } from "@branchink/db";
import { getCurrentAdminSession } from "@/lib/admin-auth";
import { AdminHeader } from "@/components/AdminHeader";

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

      <main className="mx-auto max-w-6xl px-6 py-10 space-y-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Moderation &amp; Security Overview</h1>
          <p className="mt-1 text-sm text-slate-400">
            Running on isolated origin <code className="font-mono text-teal-300">admin.localhost:3000</code> (prod:{" "}
            <code className="font-mono text-teal-300">admin.branchink.bmrauf.me</code>).
          </p>
        </div>

        {!dbReady ? (
          <div className="rounded-xl border border-amber-700/60 bg-amber-950/40 px-4 py-3 text-xs text-amber-200">
            <strong>Neon DB not connected yet:</strong> Add <code className="font-mono">DATABASE_URL</code> (and optionally{" "}
            <code className="font-mono">ADMIN_DATABASE_URL</code>) to <code className="font-mono">.env</code> and run{" "}
            <code className="font-mono">npm run db:push</code> to populate live stats, reports, and audit logs.
          </div>
        ) : null}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "Users", value: stats.users },
            { label: "Living Posts", value: stats.posts },
            { label: "Patches", value: stats.openPatches },
            { label: "Reports", value: stats.openReports },
          ].map((card) => (
            <div key={card.label} className="rounded-xl border border-slate-800 bg-slate-900 p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{card.label}</p>
              <p className="mt-2 text-3xl font-bold text-white">{card.value}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="rounded-xl border border-slate-800 bg-slate-900 p-5">
            <h2 className="text-sm font-semibold text-white mb-3">Moderation Queue</h2>
            {openReportRows.length === 0 ? (
              <p className="text-xs text-slate-500">No reports in queue.</p>
            ) : (
              <ul className="space-y-2.5 text-xs">
                {openReportRows.map((rep) => (
                  <li key={rep.id} className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
                    <div className="flex justify-between font-medium text-slate-200">
                      <span>{rep.targetType}: {rep.targetId}</span>
                      <span className="text-amber-300">{rep.status}</span>
                    </div>
                    <p className="mt-1 text-slate-400">{rep.reason}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-xl border border-slate-800 bg-slate-900 p-5">
            <h2 className="text-sm font-semibold text-white mb-3">Immutable Audit Log</h2>
            {recentAudits.length === 0 ? (
              <p className="text-xs text-slate-500">
                Audit events will appear here automatically once Neon is connected.
              </p>
            ) : (
              <ul className="space-y-2.5 text-xs">
                {recentAudits.map((log) => (
                  <li key={log.id} className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
                    <div className="flex justify-between font-mono text-teal-300">
                      <span>{log.action}</span>
                      <span className="text-slate-500">{new Date(log.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="mt-1 text-slate-400">
                      {log.actorEmail} — {log.reason}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <h2 className="text-sm font-semibold text-white mb-3">Active Security Controls</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs text-slate-300">
            {[
              "Separate Next.js Worker deployment",
              "Host-only SameSite=Strict cookie",
              "Separate ADMIN_SESSION_SECRET",
              "Constant-time credential verification",
              "No indexing (X-Robots / robots: noindex)",
              "Cloudflare Zero Trust Access ready",
            ].map((item) => (
              <div key={item} className="rounded-lg border border-slate-800 bg-slate-950/50 px-3 py-2 flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-teal-400" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
