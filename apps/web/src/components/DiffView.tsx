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
    <div className="overflow-hidden rounded-xl border border-stone-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-stone-50 px-4 py-2.5 text-xs">
        <div className="font-medium text-stone-700">
          Comparing <span className="font-mono text-stone-900">{beforeLabel}</span> →{" "}
          <span className="font-mono text-stone-900">{afterLabel}</span>
        </div>
        <div className="flex items-center gap-3 font-mono">
          <span className="text-emerald-700">+{diff.added}</span>
          <span className="text-rose-700">-{diff.removed}</span>
        </div>
      </div>

      <div className="max-h-[460px] overflow-auto font-mono text-xs leading-6">
        {diff.lines.map((line, index) => (
          <div
            key={`${index}-${line.type}`}
            className={`flex gap-3 px-4 whitespace-pre-wrap break-words ${
              line.type === "added"
                ? "bg-emerald-50 text-emerald-950"
                : line.type === "removed"
                ? "bg-rose-50 text-rose-950"
                : "text-stone-600"
            }`}
          >
            <span className="w-8 shrink-0 select-none text-right text-stone-400">
              {line.lineOld ?? ""}
            </span>
            <span className="w-8 shrink-0 select-none text-right text-stone-400">
              {line.lineNew ?? ""}
            </span>
            <span className="w-3 shrink-0 select-none font-bold">
              {line.type === "added" ? "+" : line.type === "removed" ? "-" : " "}
            </span>
            <span className="flex-1">{line.text || " "}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
