"use client";

import { useState } from "react";

export interface ActivityLogEntry {
  id: string;
  action: string;
  actorEmail: string;
  targetType: string;
  targetId: string;
  targetLabel: string | null;
  reason: string;
  ipHash: string;
  createdAt: string;
}

export type AuditFilter = "all" | "post" | "user" | "report" | "maintenance" | "auth";

const FILTERS: Array<{ id: AuditFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "post", label: "Posts" },
  { id: "user", label: "Users" },
  { id: "report", label: "Reports" },
  { id: "maintenance", label: "Maintenance" },
  { id: "auth", label: "Sign-ins" },
];

function getActionMeta(action: string): { label: string; tone: string; dot: string } {
  switch (action) {
    case "moderation.remove_post":
      return {
        label: "Post removed",
        tone: "border-[#fecdd3] bg-[#fff1f2] text-[#be123c] dark:border-[#9f1239] dark:bg-[#4c0519]/50 dark:text-[#fda4af]",
        dot: "bg-[#e11d48] dark:bg-[#fb7185]",
      };
    case "moderation.restore_post":
      return {
        label: "Post restored",
        tone: "border-[#99f6e4] bg-[#f0fdfa] text-[#0f766e] dark:border-[#115e59] dark:bg-[#042f2e]/70 dark:text-[#5eead4]",
        dot: "bg-[#0f766e] dark:bg-[#2dd4bf]",
      };
    case "moderation.ban_user":
      return {
        label: "User banned",
        tone: "border-[#fecdd3] bg-[#fff1f2] text-[#be123c] dark:border-[#9f1239] dark:bg-[#4c0519]/50 dark:text-[#fda4af]",
        dot: "bg-[#e11d48] dark:bg-[#fb7185]",
      };
    case "moderation.suspend_user":
      return {
        label: "User suspended",
        tone: "border-[#fde68a] bg-[#fffbeb] text-[#92400e] dark:border-[#92400e] dark:bg-[#451a03]/50 dark:text-[#fcd34d]",
        dot: "bg-[#d97706] dark:bg-[#fbbf24]",
      };
    case "moderation.activate_user":
      return {
        label: "User restored",
        tone: "border-[#99f6e4] bg-[#f0fdfa] text-[#0f766e] dark:border-[#115e59] dark:bg-[#042f2e]/70 dark:text-[#5eead4]",
        dot: "bg-[#0f766e] dark:bg-[#2dd4bf]",
      };
    case "moderation.resolve_report":
      return {
        label: "Report actioned",
        tone: "border-[#99f6e4] bg-[#f0fdfa] text-[#0f766e] dark:border-[#115e59] dark:bg-[#042f2e]/70 dark:text-[#5eead4]",
        dot: "bg-[#0f766e] dark:bg-[#2dd4bf]",
      };
    case "moderation.dismiss_report":
      return {
        label: "Report dismissed",
        tone: "border-[#e2e5ea] bg-[#f3f4f6] text-[#4b5563] dark:border-[#2a3441] dark:bg-[#1a222d] dark:text-[#cbd5e1]",
        dot: "bg-[#6b7280] dark:bg-[#94a3b8]",
      };
    case "maintenance.retry_outbox":
      return {
        label: "Email queue retry",
        tone: "border-[#bae6fd] bg-[#f0f9ff] text-[#0369a1] dark:border-[#0369a1] dark:bg-[#0c4a6e]/40 dark:text-[#7dd3fc]",
        dot: "bg-[#0284c7] dark:bg-[#38bdf8]",
      };
    case "maintenance.cleanup_expired":
      return {
        label: "Expired data cleaned",
        tone: "border-[#bae6fd] bg-[#f0f9ff] text-[#0369a1] dark:border-[#0369a1] dark:bg-[#0c4a6e]/40 dark:text-[#7dd3fc]",
        dot: "bg-[#0284c7] dark:bg-[#38bdf8]",
      };
    case "admin.2fa_enabled":
      return {
        label: "2FA enabled",
        tone: "border-[#99f6e4] bg-[#f0fdfa] text-[#0f766e] dark:border-[#115e59] dark:bg-[#042f2e]/70 dark:text-[#5eead4]",
        dot: "bg-[#0f766e] dark:bg-[#2dd4bf]",
      };
    case "admin.2fa_disabled":
      return {
        label: "2FA disabled",
        tone: "border-[#fde68a] bg-[#fffbeb] text-[#92400e] dark:border-[#92400e] dark:bg-[#451a03]/50 dark:text-[#fcd34d]",
        dot: "bg-[#d97706] dark:bg-[#fbbf24]",
      };
    case "admin.passkey_added":
      return {
        label: "Passkey added",
        tone: "border-[#99f6e4] bg-[#f0fdfa] text-[#0f766e] dark:border-[#115e59] dark:bg-[#042f2e]/70 dark:text-[#5eead4]",
        dot: "bg-[#0f766e] dark:bg-[#2dd4bf]",
      };
    case "admin.passkey_removed":
      return {
        label: "Passkey removed",
        tone: "border-[#fde68a] bg-[#fffbeb] text-[#92400e] dark:border-[#92400e] dark:bg-[#451a03]/50 dark:text-[#fcd34d]",
        dot: "bg-[#d97706] dark:bg-[#fbbf24]",
      };
    default:
      if (action.includes("login") || action.includes("auth")) {
        const failed = action.includes("fail");
        return {
          label: failed ? "Failed sign-in" : "Admin sign-in",
          tone: failed
            ? "border-[#fde68a] bg-[#fffbeb] text-[#92400e] dark:border-[#92400e] dark:bg-[#451a03]/50 dark:text-[#fcd34d]"
            : "border-[#e2e5ea] bg-[#f3f4f6] text-[#4b5563] dark:border-[#2a3441] dark:bg-[#1a222d] dark:text-[#cbd5e1]",
          dot: failed ? "bg-[#d97706] dark:bg-[#fbbf24]" : "bg-[#6b7280] dark:bg-[#94a3b8]",
        };
      }
      return {
        label: action.replace(/[._]/g, " "),
        tone: "border-[#e2e5ea] bg-[#f3f4f6] text-[#4b5563] dark:border-[#2a3441] dark:bg-[#1a222d] dark:text-[#cbd5e1]",
        dot: "bg-[#6b7280] dark:bg-[#94a3b8]",
      };
  }
}

function formatUtcTimestamp(iso: string): string {
  const d = new Date(iso);
  return d.toISOString().replace("T", " ").slice(0, 16) + " UTC";
}

function formatRelative(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return "just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 86400 * 30) return `${Math.floor(diffSec / 86400)}d ago`;
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function ActivityLogPanel({
  initialEntries,
  initialFilter,
  limit,
  publicSiteUrl,
}: {
  initialEntries: ActivityLogEntry[];
  initialFilter: AuditFilter;
  limit: number;
  publicSiteUrl?: string;
}) {
  const [entries, setEntries] = useState<ActivityLogEntry[]>(initialEntries);
  const [activeFilter, setActiveFilter] = useState<AuditFilter>(initialFilter);
  const [loading, setLoading] = useState(false);

  async function selectFilter(nextFilter: AuditFilter) {
    setActiveFilter(nextFilter);
    setLoading(true);
    try {
      const url = new URL(window.location.href);
      if (nextFilter === "all") url.searchParams.delete("audit");
      else url.searchParams.set("audit", nextFilter);
      window.history.replaceState(null, "", url.pathname + url.search);

      const res = await fetch(`/api/audit-logs?filter=${encodeURIComponent(nextFilter)}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as { entries: ActivityLogEntry[] };
        setEntries(data.entries);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-2xl border border-[#e5e7eb] bg-white p-5 sm:p-6 dark:border-[#222c38] dark:bg-[#121820]">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-bold text-[#111827] dark:text-[#f3f4f6]">Activity Log</h2>
          <p className="mt-0.5 text-[11px] text-[#6b7280] tabular-nums dark:text-[#64748b]">
            Showing latest {limit} recorded events.
          </p>
        </div>

        <nav aria-label="Filter activity log" className="flex flex-wrap items-center gap-1.5">
          {FILTERS.map((f) => {
            const active = activeFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={active}
                onClick={() => void selectFilter(f.id)}
                className={`min-h-[32px] cursor-pointer rounded-lg border px-2.5 text-[11px] font-semibold transition-colors ${
                  active
                    ? "border-[#0f766e] bg-[#f0fdfa] text-[#0f766e] dark:border-[#14b8a6] dark:bg-[#042f2e] dark:text-[#5eead4]"
                    : "border-[#e2e5ea] bg-[#f9fafb] text-[#4b5563] hover:text-[#111827] dark:border-[#2a3441] dark:bg-[#0b0f14] dark:text-[#94a3b8] dark:hover:text-[#f3f4f6]"
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </nav>
      </div>

      <div className={`transition-opacity duration-150 ${loading ? "opacity-60" : "opacity-100"}`}>
        {entries.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-[#d1d5db] p-6 text-center text-xs text-[#6b7280] dark:border-[#2a3441] dark:text-[#94a3b8]">
            No activity matching this filter yet.
          </p>
        ) : (
          <ol className="mt-5 space-y-3">
            {entries.map((entry) => {
              const meta = getActionMeta(entry.action);
              const utcLabel = formatUtcTimestamp(entry.createdAt);
              const isPostLink = entry.targetType === "post" && entry.targetLabel && publicSiteUrl;

              return (
                <li
                  key={entry.id}
                  className="relative flex gap-3.5 rounded-xl border border-[#e5e7eb] bg-[#f9fafb] p-4 dark:border-[#222c38] dark:bg-[#0b0f14]"
                >
                  <div className="mt-1.5 flex shrink-0 flex-col items-center">
                    <span className={`h-2.5 w-2.5 rounded-full ${meta.dot}`} />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.tone}`}
                        >
                          {meta.label}
                        </span>

                        {isPostLink ? (
                          <a
                            href={`${publicSiteUrl}/posts/${entry.targetLabel}`}
                            target="_blank"
                            rel="noreferrer"
                            className="font-mono text-[11px] font-medium text-[#0f766e] hover:underline truncate max-w-[260px] dark:text-[#2dd4bf]"
                          >
                            /posts/{entry.targetLabel} ↗
                          </a>
                        ) : entry.targetType === "user" && entry.targetLabel ? (
                          <span className="font-mono text-[11px] font-medium text-[#374151] dark:text-[#cbd5e1]">
                            @{entry.targetLabel}
                          </span>
                        ) : (
                          <span className="font-mono text-[11px] text-[#6b7280] dark:text-[#64748b]">
                            {entry.targetType}: {entry.targetId.slice(0, 12)}
                          </span>
                        )}
                      </div>

                      <time
                        dateTime={entry.createdAt}
                        title={utcLabel}
                        suppressHydrationWarning
                        className="font-mono text-[11px] text-[#6b7280] tabular-nums whitespace-nowrap dark:text-[#64748b]"
                      >
                        {formatRelative(entry.createdAt)}
                      </time>
                    </div>

                    {entry.reason ? (
                      <p className="text-xs leading-relaxed text-[#374151] dark:text-[#cbd5e1]">
                        {entry.reason}
                      </p>
                    ) : null}

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#6b7280] dark:text-[#64748b]">
                      <span>
                        By <strong className="font-medium text-[#374151] dark:text-[#94a3b8]">{entry.actorEmail}</strong>
                      </span>
                      {entry.ipHash ? (
                        <span className="font-mono" title="Anonymized client fingerprint">
                          fp:{entry.ipHash.slice(0, 8)}
                        </span>
                      ) : null}
                      <span className="hidden sm:inline font-mono">{utcLabel}</span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </section>
  );
}
