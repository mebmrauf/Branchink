"use client";

import { useState } from "react";
import { ActivityLogPanel, type ActivityLogEntry, type AuditFilter } from "./ActivityLogPanel";
import { AdminModerationPanel, type AdminReportRow } from "./AdminModerationPanel";
import { AdminPostsPanel, type AdminPostRow } from "./AdminPostsPanel";
import { AdminSecurityPanel } from "./AdminSecurityPanel";
import { AdminUsersPanel, type AdminUserRow } from "./AdminUsersPanel";
import { MaintenanceControls } from "./MaintenanceControls";

export type AdminTab =
  | "overview"
  | "moderation"
  | "users"
  | "posts"
  | "activity"
  | "maintenance"
  | "security";

const TABS: Array<{ id: AdminTab; label: string }> = [
  { id: "overview", label: "Overview" },
  { id: "moderation", label: "Moderation" },
  { id: "users", label: "Users" },
  { id: "posts", label: "Posts" },
  { id: "activity", label: "Activity" },
  { id: "maintenance", label: "Maintenance" },
  { id: "security", label: "Security" },
];

export function AdminDashboardShell({
  initialTab,
  stats,
  outboxStats,
  reports,
  users,
  posts,
  audits,
  userQuery,
  auditFilter,
  limits,
  publicSiteUrl,
}: {
  initialTab: AdminTab;
  stats: { users: number; posts: number; openPatches: number; openReports: number };
  outboxStats: { pending: number; sent: number; failed: number };
  reports: AdminReportRow[];
  users: AdminUserRow[];
  posts: AdminPostRow[];
  audits: ActivityLogEntry[];
  userQuery: string;
  auditFilter: AuditFilter;
  limits: { adminReportRows: number; adminUserRows: number; adminAuditRows: number };
  publicSiteUrl?: string;
}) {
  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);
  const [openReportsCount, setOpenReportsCount] = useState(stats.openReports);

  function selectTab(tab: AdminTab) {
    setActiveTab(tab);
    const url = new URL(window.location.href);
    if (tab === "overview") url.searchParams.delete("tab");
    else url.searchParams.set("tab", tab);
    window.history.replaceState(null, "", url.pathname + url.search);
  }

  function handleOpenReportDelta(delta: number) {
    setOpenReportsCount((prev) => Math.max(0, prev + delta));
  }

  return (
    <div className="space-y-6">
      <div
        role="tablist"
        aria-label="Admin sections"
        className="flex items-center gap-1 overflow-x-auto border-b border-[#e5e7eb] dark:border-[#222c38]"
      >
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => selectTab(tab.id)}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                active
                  ? "border-[#0f766e] text-[#0f766e] dark:border-[#2dd4bf] dark:text-[#5eead4]"
                  : "border-transparent text-[#6b7280] hover:text-[#111827] dark:text-[#94a3b8] dark:hover:text-[#f3f4f6]"
              }`}
            >
              <span>{tab.label}</span>
              {tab.id === "moderation" && openReportsCount > 0 ? (
                <span className="rounded-full bg-[#fef3c7] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#92400e] tabular-nums dark:bg-[#451a03] dark:text-[#fcd34d]">
                  {openReportsCount}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {activeTab === "overview" ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3.5 sm:gap-4 lg:grid-cols-4">
            {[
              { label: "Users", value: stats.users, tab: "users" as AdminTab },
              { label: "Posts", value: stats.posts, tab: "posts" as AdminTab },
              { label: "Open Edits", value: stats.openPatches, tab: "posts" as AdminTab },
              { label: "Open Reports", value: openReportsCount, tab: "moderation" as AdminTab },
            ].map((card) => (
              <button
                key={card.label}
                type="button"
                onClick={() => selectTab(card.tab)}
                className="cursor-pointer rounded-2xl border border-[#e5e7eb] bg-white p-5 text-left transition-colors hover:border-[#0f766e]/50 dark:border-[#222c38] dark:bg-[#121820] dark:hover:border-[#2dd4bf]/40"
              >
                <p className="text-xs font-medium text-[#6b7280] dark:text-[#94a3b8]">{card.label}</p>
                <p className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-[#111827] tabular-nums dark:text-[#f3f4f6]">
                  {card.value}
                </p>
              </button>
            ))}
          </div>

          <AdminModerationPanel
            initialReports={reports}
            limit={limits.adminReportRows}
            publicSiteUrl={publicSiteUrl}
            onOpenCountChange={handleOpenReportDelta}
          />

          <ActivityLogPanel
            initialEntries={audits}
            initialFilter={auditFilter}
            limit={limits.adminAuditRows}
            publicSiteUrl={publicSiteUrl}
          />
        </div>
      ) : null}

      {activeTab === "moderation" ? (
        <AdminModerationPanel
          initialReports={reports}
          limit={limits.adminReportRows}
          publicSiteUrl={publicSiteUrl}
          onOpenCountChange={handleOpenReportDelta}
        />
      ) : null}

      {activeTab === "users" ? (
        <AdminUsersPanel
          initialUsers={users}
          initialQuery={userQuery}
          limit={limits.adminUserRows}
        />
      ) : null}

      {activeTab === "posts" ? (
        <AdminPostsPanel
          initialPosts={posts}
          limit={limits.adminUserRows}
          publicSiteUrl={publicSiteUrl}
        />
      ) : null}

      {activeTab === "activity" ? (
        <ActivityLogPanel
          initialEntries={audits}
          initialFilter={auditFilter}
          limit={limits.adminAuditRows}
          publicSiteUrl={publicSiteUrl}
        />
      ) : null}

      {activeTab === "maintenance" ? (
        <MaintenanceControls
          pendingEmails={outboxStats.pending}
          failedEmails={outboxStats.failed}
          sentEmails={outboxStats.sent}
        />
      ) : null}

      {activeTab === "security" ? <AdminSecurityPanel /> : null}
    </div>
  );
}
