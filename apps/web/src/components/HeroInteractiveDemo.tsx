"use client";

import { useState } from "react";
import { Badge } from "@branchink/ui";
import { BookOpenIcon, CheckCircleIcon, CompareIcon, GitPullIcon } from "./Icons";

type DemoTab = "read" | "diff" | "patch";

const TABS: Array<{ id: DemoTab; label: string; icon: typeof BookOpenIcon }> = [
  { id: "read", label: "Read", icon: BookOpenIcon },
  { id: "diff", label: "See changes", icon: CompareIcon },
  { id: "patch", label: "Suggest edit", icon: GitPullIcon },
];

export function HeroInteractiveDemo() {
  const [tab, setTab] = useState<DemoTab>("diff");

  return (
    <div className="rounded-2xl border border-[#e5e7eb] bg-white shadow-[0_8px_30px_rgba(15,23,42,0.06)] overflow-hidden dark:border-[#222c38] dark:bg-[#121820] dark:shadow-none">
      {/* Tab switcher */}
      <div
        role="tablist"
        aria-label="Preview how BranchInk works"
        className="flex items-center gap-1 border-b border-[#e5e7eb] bg-[#f8f9f7] p-2 dark:border-[#222c38] dark:bg-[#0e1319]"
      >
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(id)}
              className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] dark:focus-visible:ring-[#2dd4bf] ${
                active
                  ? "bg-white text-[#0f766e] shadow-sm dark:bg-[#161e27] dark:text-[#5eead4]"
                  : "text-[#6b7280] hover:text-[#111827] dark:text-[#94a3b8] dark:hover:text-[#f3f4f6]"
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>

      {/* Preview body */}
      <div className="p-5 min-h-[14.5rem] flex flex-col justify-between gap-4">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge tone="pine">Edition 2</Badge>
            <span className="text-[11px] font-medium text-[#6b7280] dark:text-[#94a3b8]">
              Updated 2 days ago
            </span>
          </div>

          <h3 className="bk-serif text-lg font-bold leading-snug text-[#111827] dark:text-[#f3f4f6]">
            Running Serverless Postgres at the Edge
          </h3>

          {tab === "read" ? (
            <p className="text-sm leading-relaxed text-[#4b5563] dark:text-[#cbd5e1]">
              Create a fresh database client per request so edge runtimes never share closed sockets
              across concurrent requests. Turn on regional placement to keep queries close to users.
            </p>
          ) : null}

          {tab === "diff" ? (
            <div className="space-y-1.5 rounded-xl border border-[#e5e7eb] bg-[#f8f9f7] p-3 text-xs leading-relaxed dark:border-[#222c38] dark:bg-[#0b0f14]">
              <div className="rounded-lg bg-[#fff1f2] px-2.5 py-1.5 text-[#9f1239] line-through dark:bg-[#4c0519]/65 dark:text-[#fecdd3]">
                Reuse one global database client across all requests.
              </div>
              <div className="rounded-lg bg-[#ecfdf5] px-2.5 py-1.5 text-[#065f46] dark:bg-[#022c22]/60 dark:text-[#6ee7b7]">
                Create a fresh client per request to avoid stale sockets.
              </div>
            </div>
          ) : null}

          {tab === "patch" ? (
            <div className="space-y-2.5 rounded-xl border border-[#99f6e4] bg-[#f0fdfa] p-3 text-xs dark:border-[#115e59] dark:bg-[#042f2e]/50">
              <div className="flex items-center gap-1.5 font-semibold text-[#0f766e] dark:text-[#5eead4]">
                <CheckCircleIcon className="h-3.5 w-3.5 shrink-0" />
                Reader suggestion from @tania accepted
              </div>
              <p className="text-[#115e59] dark:text-[#ccfbf1]">
                &ldquo;Clarified how regional placement cuts latency by keeping compute near Postgres.&rdquo;
              </p>
            </div>
          ) : null}
        </div>

        <div className="flex items-center justify-between border-t border-[#e5e7eb] pt-3 text-[11px] text-[#6b7280] dark:border-[#222c38] dark:text-[#94a3b8]">
          <span>Author + 1 co-author credited</span>
          <span className="font-semibold text-[#0f766e] dark:text-[#5eead4]">History preserved</span>
        </div>
      </div>
    </div>
  );
}
