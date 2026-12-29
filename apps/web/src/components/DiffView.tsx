"use client";

import { useMemo } from "react";
import { computeLineDiff } from "@branchink/core/diff";

export function DiffView({
  beforeLabel,
  afterLabel,
  beforeText,
  afterText,
}: {
  beforeLabel: string;
  afterLabel: string;
  beforeText: string;
  afterText: string;
}) {
  const diff = useMemo(() => computeLineDiff(beforeText, afterText), [beforeText, afterText]);

  return (
    <div className="overflow-hidden rounded-xl border border-[#e5e7eb] bg-white max-w-full dark:border-[#222c38] dark:bg-[#121820]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5e7eb] bg-[#f8f9f7] px-3.5 py-2 text-xs dark:border-[#222c38] dark:bg-[#0b0f14]">
        <div className="font-medium text-[#4b5563] dark:text-[#94a3b8]">
          <span className="font-mono font-semibold text-[#111827] dark:text-[#f3f4f6]">{beforeLabel}</span>
          <span className="mx-1.5 text-[#6b7280] dark:text-[#64748b]">to</span>
          <span className="font-mono font-semibold text-[#111827] dark:text-[#f3f4f6]">{afterLabel}</span>
        </div>
        <div className="flex items-center gap-3 font-mono font-medium tabular-nums">
          <span className="text-[#15803d] dark:text-[#4ade80]">+{diff.added}</span>
          <span className="text-[#be123c] dark:text-[#fda4af]">-{diff.removed}</span>
        </div>
      </div>

      <div className="max-h-[460px] overflow-x-auto overflow-y-auto font-mono text-[11px] sm:text-xs leading-6">
        <div className="min-w-[320px]">
          {diff.lines.map((line, index) => (
            <div
              key={`${index}-${line.type}`}
              className={`flex gap-2.5 sm:gap-3 px-3 sm:px-4 whitespace-pre-wrap break-words ${
                line.type === "added"
                  ? "bg-[#ecfdf5] text-[#065f46] dark:bg-[#052e16]/60 dark:text-[#86efac]"
                  : line.type === "removed"
                  ? "bg-[#fff1f2] text-[#9f1239] dark:bg-[#4c0519]/40 dark:text-[#fda4af]"
                  : "text-[#4b5563] dark:text-[#cbd5e1]"
              }`}
            >
              <span className="hidden sm:inline w-7 shrink-0 select-none text-right text-[#6b7280] tabular-nums dark:text-[#64748b]">
                {line.lineOld ?? ""}
              </span>
              <span className="w-7 shrink-0 select-none text-right text-[#6b7280] tabular-nums dark:text-[#64748b]">
                {line.lineNew ?? ""}
              </span>
              <span className="w-3 shrink-0 select-none font-bold">
                {line.type === "added" ? "+" : line.type === "removed" ? "-" : " "}
              </span>
              <span className="min-w-0 flex-1">{line.text || " "}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
