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
    <div className="overflow-hidden rounded-xl border border-[#e4e0d8] bg-white max-w-full dark:border-[#252e38] dark:bg-[#171d23]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4e0d8] bg-[#efece6] px-3.5 py-2 text-xs dark:border-[#252e38] dark:bg-[#101418]">
        <div className="font-medium text-[#52524e] dark:text-[#c5ccd4]">
          <span className="font-mono font-semibold text-[#14181c] dark:text-[#f7f5f0]">{beforeLabel}</span>
          <span className="mx-1.5 text-[#73706a] dark:text-[#9aa4ae]">to</span>
          <span className="font-mono font-semibold text-[#14181c] dark:text-[#f7f5f0]">{afterLabel}</span>
        </div>
        <div className="flex items-center gap-3 font-mono font-medium tabular-nums">
          <span className="text-[#14532d] dark:text-[#86efac]">+{diff.added}</span>
          <span className="text-[#881337] dark:text-[#fda4af]">-{diff.removed}</span>
        </div>
      </div>

      <div className="max-h-[460px] overflow-x-auto overflow-y-auto font-mono text-[11px] sm:text-xs leading-6">
        <div className="min-w-[320px]">
          {diff.lines.map((line, index) => (
            <div
              key={`${index}-${line.type}`}
              className={`flex gap-2.5 sm:gap-3 px-3 sm:px-4 whitespace-pre-wrap break-words ${
                line.type === "added"
                  ? "bg-[#eaf4ec] text-[#14532d] dark:bg-[#0d2818] dark:text-[#86efac]"
                  : line.type === "removed"
                  ? "bg-[#fcebef] text-[#881337] dark:bg-[#2a1216] dark:text-[#fda4af]"
                  : "text-[#52524e] dark:text-[#c5ccd4]"
              }`}
            >
              <span className="hidden sm:inline w-7 shrink-0 select-none text-right text-[#73706a] tabular-nums dark:text-[#7c8794]">
                {line.lineOld ?? ""}
              </span>
              <span className="w-7 shrink-0 select-none text-right text-[#73706a] tabular-nums dark:text-[#7c8794]">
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
