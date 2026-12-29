import type { ReactNode } from "react";

type BadgeTone = "neutral" | "pine" | "ochre" | "rose" | "slate";

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral:
    "bg-[#f3f4f6] text-[#4b5563] border-[#e5e7eb] dark:bg-[#1a222d] dark:text-[#cbd5e1] dark:border-[#2a3441]",
  pine:
    "bg-[#f0fdfa] text-[#0f766e] border-[#99f6e4] dark:bg-[#042f2e]/70 dark:text-[#5eead4] dark:border-[#115e59]",
  ochre:
    "bg-[#fffbeb] text-[#b45309] border-[#fde68a] dark:bg-[#451a03]/50 dark:text-[#fcd34d] dark:border-[#92400e]",
  rose:
    "bg-[#fff1f2] text-[#be123c] border-[#fecdd3] dark:bg-[#4c0519]/50 dark:text-[#fda4af] dark:border-[#9f1239]",
  slate: "bg-[#1e293b] text-[#e2e8f0] border-[#334155]",
};

export interface BadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}

export function Badge({ children, tone = "neutral", className = "" }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.01em] whitespace-nowrap tabular-nums ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
