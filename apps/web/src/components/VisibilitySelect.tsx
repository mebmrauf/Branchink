"use client";

import { useEffect, useRef, useState } from "react";
import type { PostVisibility } from "@branchink/core";
import { CheckIcon } from "./Icons";

const OPTIONS: Array<{
  value: PostVisibility;
  label: string;
  desc: string;
  dot: string;
}> = [
  {
    value: "public",
    label: "Public",
    desc: "Visible to everyone and searchable",
    dot: "bg-[#14b8a6]",
  },
  {
    value: "followers",
    label: "Followers only",
    desc: "Only you and your followers",
    dot: "bg-[#f59e0b]",
  },
  {
    value: "private",
    label: "Private",
    desc: "Visible only to you",
    dot: "bg-[#fb7185]",
  },
];

export function VisibilitySelect({
  value,
  onChange,
  align = "right",
}: {
  value: PostVisibility;
  onChange: (next: PostVisibility) => void;
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const [resolvedAlign, setResolvedAlign] = useState<"left" | "right">(align);
  const ref = useRef<HTMLDivElement>(null);
  const current = OPTIONS.find((o) => o.value === value) ?? OPTIONS[0]!;

  useEffect(() => {
    if (!open) return;
    if (ref.current) {
      const rect = ref.current.getBoundingClientRect();
      const menuWidth = 224;
      if (rect.right - menuWidth < 12) setResolvedAlign("left");
      else if (rect.left + menuWidth > window.innerWidth - 12) setResolvedAlign("right");
      else setResolvedAlign(align);
    }
    function onDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, align]);

  return (
    <div ref={ref} className="relative inline-block shrink-0">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Post visibility: ${current.label}`}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl border border-[#e2e5ea] bg-white px-3 text-xs font-semibold text-[#111827] whitespace-nowrap transition-colors hover:bg-[#f3f4f6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] dark:border-[#2a3441] dark:bg-[#161e27] dark:text-[#f3f4f6] dark:hover:bg-[#1e2936] dark:focus-visible:ring-[#2dd4bf]"
      >
        <span className={`h-2 w-2 shrink-0 rounded-full ${current.dot}`} />
        <span>{current.label}</span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={`shrink-0 text-[#6b7280] transition-transform duration-150 dark:text-[#94a3b8] ${
            open ? "rotate-180" : ""
          }`}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open ? (
        <div
          role="listbox"
          aria-label="Choose visibility"
          className={`absolute z-40 mt-2 w-56 max-w-[calc(100vw-2rem)] rounded-2xl border border-[#e5e7eb] bg-white p-1.5 shadow-[0_12px_32px_rgba(15,23,42,0.12)] dark:border-[#2a3441] dark:bg-[#161e27] dark:shadow-[0_12px_32px_rgba(0,0,0,0.45)] ${
            resolvedAlign === "right" ? "right-0" : "left-0"
          }`}
        >
          {OPTIONS.map((opt) => {
            const selected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`flex w-full cursor-pointer items-start justify-between gap-2 rounded-xl px-3 py-2 text-left transition-colors ${
                  selected
                    ? "bg-[#f0fdfa] text-[#0f766e] dark:bg-[#042f2e] dark:text-[#5eead4]"
                    : "text-[#111827] hover:bg-[#f3f4f6] dark:text-[#f3f4f6] dark:hover:bg-[#1e2936]"
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${opt.dot}`} />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold">{opt.label}</p>
                    <p className="mt-0.5 text-[11px] font-normal text-[#6b7280] dark:text-[#94a3b8]">
                      {opt.desc}
                    </p>
                  </div>
                </div>
                {selected ? <CheckIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
