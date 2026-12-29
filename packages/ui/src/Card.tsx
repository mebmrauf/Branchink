import type { ReactNode } from "react";

export interface CardProps {
  children: ReactNode;
  className?: string;
}

export function Card({ children, className = "" }: CardProps) {
  return (
    <div
      className={`rounded-xl border border-[#e4e0d8] bg-white shadow-[0_1px_2px_rgba(20,24,28,0.03)] dark:border-[#252e38] dark:bg-[#171d23] dark:shadow-none ${className}`}
    >
      {children}
    </div>
  );
}
