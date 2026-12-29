import type { ReactNode } from "react";

type BadgeTone = "neutral" | "pine" | "ochre" | "rose" | "slate";

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-[#efece6] text-[#52524e] border-[#e4e0d8] dark:bg-[#101418] dark:text-[#c5ccd4] dark:border-[#2f3a47]",
  pine: "bg-[#e8f0ee] text-[#134e4a] border-[#c8dad6] dark:bg-[#0f2927] dark:text-[#99f6e4] dark:border-[#134e4a]",
  ochre: "bg-[#fdf4e7] text-[#9a3412] border-[#efd6b0] dark:bg-[#271709] dark:text-[#fde68a] dark:border-[#78350f]",
  rose: "bg-[#fcebef] text-[#881337] border-[#f0c7d3] dark:bg-[#2a1216] dark:text-[#fecdd3] dark:border-[#7f1d1d]",
  slate: "bg-[#1d252e] text-[#d4dde5] border-[#2d3844]",
};

export interface BadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}

export function Badge({ children, tone = "neutral", className = "" }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium tracking-[0.01em] whitespace-nowrap tabular-nums ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
