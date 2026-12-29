"use client";

import { useState } from "react";
import { ModerationActionButton } from "./ModerationControls";

export interface AdminReportRow {
  id: string;
  targetType: string;
  targetId: string;
  targetLabel: string | null;
  reason: string;
  details?: string;
  status: string;
  resolutionNote?: string;
  createdAt?: string;
}

export function AdminModerationPanel({
  initialReports,
  limit,
  publicSiteUrl,
  onOpenCountChange,
}: {
  initialReports: AdminReportRow[];
  limit: number;
  publicSiteUrl?: string;
  onOpenCountChange?: (delta: number) => void;
}) {
  const [rows, setRows] = useState<AdminReportRow[]>(initialReports);
  const [refreshing, setRefreshing] = useState(false);

  async function refreshList() {
    setRefreshing(true);
    try {
      const res = await fetch("/api/reports", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { reports: AdminReportRow[] };
        setRows(data.reports ?? []);
      }
    } finally {
      setRefreshing(false);
    }
  }

  function updateReportStatus(id: string, nextStatus: string, note: string) {
    setRows((prev) =>
      prev.map((rep) => {
        if (rep.id !== id) return rep;
        if (rep.status === "open" && nextStatus !== "open") {
          onOpenCountChange?.(-1);
        }
        return { ...rep, status: nextStatus, resolutionNote: note };
      })
    );
  }

  return (
    <section className="rounded-2xl border border-[#e5e7eb] bg-white p-5 sm:p-6 dark:border-[#222c38] dark:bg-[#121820]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-[#111827] dark:text-[#f3f4f6]">Moderation Queue</h2>
          <p className="mt-0.5 text-[11px] text-[#6b7280] tabular-nums dark:text-[#64748b]">
            Latest {limit} submitted reports.
          </p>
        </div>
        <button
          type="button"
          disabled={refreshing}
          onClick={() => void refreshList()}
          className="min-h-[36px] cursor-pointer rounded-xl border border-[#e2e5ea] bg-white px-3 text-xs font-semibold text-[#374151] transition-colors hover:bg-[#f3f4f6] disabled:opacity-50 dark:border-[#2a3441] dark:bg-[#161e27] dark:text-[#cbd5e1] dark:hover:bg-[#1e2936]"
        >
          {refreshing ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[#d1d5db] p-6 text-center text-xs text-[#6b7280] dark:border-[#2a3441] dark:text-[#94a3b8]">
          No reports right now.
        </p>
      ) : (
        <ul className="space-y-3 text-xs">
          {rows.map((rep) => {
            const isPostLink = rep.targetType === "post" && rep.targetLabel && publicSiteUrl;
            const statusTone =
              rep.status === "open"
                ? "border-[#fde68a] bg-[#fffbeb] text-[#92400e] dark:border-[#92400e] dark:bg-[#451a03]/50 dark:text-[#fcd34d]"
                : rep.status === "actioned"
                ? "border-[#99f6e4] bg-[#f0fdfa] text-[#0f766e] dark:border-[#115e59] dark:bg-[#042f2e]/70 dark:text-[#5eead4]"
                : "border-[#e2e5ea] bg-[#f3f4f6] text-[#4b5563] dark:border-[#2a3441] dark:bg-[#1a222d] dark:text-[#cbd5e1]";

            return (
              <li
                key={rep.id}
                className="rounded-xl border border-[#e5e7eb] bg-[#f9fafb] p-4 dark:border-[#222c38] dark:bg-[#0b0f14]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-[#111827] dark:text-[#f3f4f6]">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <span className="rounded-md border border-[#e2e5ea] bg-white px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#6b7280] dark:border-[#2a3441] dark:bg-[#121820] dark:text-[#94a3b8]">
                      {rep.targetType}
                    </span>
                    {isPostLink ? (
                      <a
                        href={`${publicSiteUrl}/posts/${rep.targetLabel}`}
                        target="_blank"
                        rel="noreferrer"
                        className="truncate font-mono text-xs text-[#0f766e] hover:underline dark:text-[#2dd4bf]"
                      >
                        /posts/{rep.targetLabel} ↗
                      </a>
                    ) : rep.targetType === "user" && rep.targetLabel ? (
                      <span className="font-mono text-xs text-[#111827] dark:text-[#f3f4f6]">
                        @{rep.targetLabel}
                      </span>
                    ) : (
                      <span className="truncate font-mono text-xs text-[#6b7280] dark:text-[#94a3b8]">
                        {rep.targetId.slice(0, 12)}
                      </span>
                    )}
                  </div>
                  <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase ${statusTone}`}>
                    {rep.status}
                  </span>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-[#374151] dark:text-[#cbd5e1]">
                  {rep.reason}
                </p>
                {rep.resolutionNote ? (
                  <p className="mt-1.5 text-[11px] text-[#6b7280] dark:text-[#94a3b8]">
                    Note: {rep.resolutionNote}
                  </p>
                ) : null}

                {rep.status === "open" ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <ModerationActionButton
                      action="resolve_report"
                      targetId={rep.id}
                      label="Actioned"
                      tone="pine"
                      onSuccess={(note) => updateReportStatus(rep.id, "actioned", note)}
                    />
                    <ModerationActionButton
                      action="dismiss_report"
                      targetId={rep.id}
                      label="Dismiss"
                      onSuccess={(note) => updateReportStatus(rep.id, "dismissed", note)}
                    />
                    {rep.targetType === "post" ? (
                      <ModerationActionButton
                        action="remove_post"
                        targetId={rep.targetId}
                        label="Remove post"
                        tone="danger"
                        onSuccess={(note) => updateReportStatus(rep.id, "actioned", `Removed post: ${note}`)}
                      />
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
