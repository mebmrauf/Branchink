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
        tone: "border-[#9f1239] bg-[#4c0519]/50 text-[#fda4af]",
        dot: "bg-[#fb7185]",
      };
    case "moderation.restore_post":
      return {
        label: "Post restored",
        tone: "border-[#115e59] bg-[#042f2e]/70 text-[#5eead4]",
        dot: "bg-[#2dd4bf]",
      };
    case "moderation.ban_user":
      return {
        label: "User banned",
        tone: "border-[#9f1239] bg-[#4c0519]/50 text-[#fda4af]",
        dot: "bg-[#fb7185]",
      };
    case "moderation.suspend_user":
      return {
        label: "User suspended",
        tone: "border-[#92400e] bg-[#451a03]/50 text-[#fcd34d]",
        dot: "bg-[#fbbf24]",
      };
    case "moderation.activate_user":
      return {
        label: "User restored",
        tone: "border-[#115e59] bg-[#042f2e]/70 text-[#5eead4]",
        dot: "bg-[#2dd4bf]",
      };
    case "moderation.resolve_report":
      return {
        label: "Report actioned",
        tone: "border-[#115e59] bg-[#042f2e]/70 text-[#5eead4]",
        dot: "bg-[#2dd4bf]",
      };
    case "moderation.dismiss_report":
      return {
        label: "Report dismissed",
        tone: "border-[#2a3441] bg-[#1a222d] text-[#cbd5e1]",
        dot: "bg-[#94a3b8]",
      };
    case "maintenance.retry_outbox":
      return {
        label: "Email queue retry",
        tone: "border-[#0369a1] bg-[#0c4a6e]/40 text-[#7dd3fc]",
        dot: "bg-[#38bdf8]",
      };
    case "maintenance.cleanup_expired":
      return {
        label: "Expired data cleaned",
        tone: "border-[#0369a1] bg-[#0c4a6e]/40 text-[#7dd3fc]",
        dot: "bg-[#38bdf8]",
      };
    default:
      if (action.includes("login") || action.includes("auth")) {
        return {
          label: action.includes("fail") ? "Failed sign-in" : "Admin sign-in",
          tone: action.includes("fail")
            ? "border-[#92400e] bg-[#451a03]/50 text-[#fcd34d]"
            : "border-[#2a3441] bg-[#1a222d] text-[#cbd5e1]",
          dot: action.includes("fail") ? "bg-[#fbbf24]" : "bg-[#94a3b8]",
        };
      }
      return {
        label: action.replace(/[._]/g, " "),
        tone: "border-[#2a3441] bg-[#1a222d] text-[#cbd5e1]",
        dot: "bg-[#94a3b8]",
      };
  }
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
    <section className="rounded-2xl border border-[#222c38] bg-[#121820] p-5 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-bold text-[#f3f4f6]">Activity Log</h2>
          <p className="mt-0.5 text-[11px] text-[#64748b] tabular-nums">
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
                className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  active
                    ? "border-[#14b8a6] bg-[#042f2e] text-[#5eead4]"
                    : "border-[#2a3441] bg-[#0b0f14] text-[#94a3b8] hover:text-[#f3f4f6]"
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
          <p className="mt-4 rounded-xl border border-dashed border-[#2a3441] p-6 text-center text-xs text-[#94a3b8]">
            No activity matching this filter yet.
          </p>
        ) : (
          <ol className="mt-5 space-y-3">
            {entries.map((entry) => {
              const meta = getActionMeta(entry.action);
              const exactTime = new Date(entry.createdAt).toLocaleString();
              const isPostLink = entry.targetType === "post" && entry.targetLabel && publicSiteUrl;

              return (
                <li
                  key={entry.id}
                  className="relative flex gap-3.5 rounded-xl border border-[#222c38] bg-[#0b0f14] p-4"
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
                            className="font-mono text-[11px] font-medium text-[#2dd4bf] hover:underline truncate max-w-[260px]"
                          >
                            /posts/{entry.targetLabel} ↗
                          </a>
                        ) : entry.targetType === "user" && entry.targetLabel ? (
                          <span className="font-mono text-[11px] font-medium text-[#cbd5e1]">
                            @{entry.targetLabel}
                          </span>
                        ) : (
                          <span className="font-mono text-[11px] text-[#64748b]">
                            {entry.targetType}: {entry.targetId.slice(0, 12)}
                          </span>
                        )}
                      </div>

                      <time
                        dateTime={entry.createdAt}
                        title={exactTime}
                        className="font-mono text-[11px] text-[#64748b] tabular-nums whitespace-nowrap"
                      >
                        {formatRelative(entry.createdAt)}
                      </time>
                    </div>

                    {entry.reason ? (
                      <p className="text-xs leading-relaxed text-[#cbd5e1]">{entry.reason}</p>
                    ) : null}

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#64748b]">
                      <span>
                        By <strong className="font-medium text-[#94a3b8]">{entry.actorEmail}</strong>
                      </span>
                      {entry.ipHash ? (
                        <span className="font-mono" title="Anonymized client fingerprint">
                          fp:{entry.ipHash.slice(0, 8)}
                        </span>
                      ) : null}
                      <span className="hidden sm:inline">{exactTime}</span>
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
