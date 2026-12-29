import type { ReactNode } from "react";

export interface CardProps {
  children: ReactNode;
  className?: string;
}

export function Card({ children, className = "" }: CardProps) {
  return (
    <div
      className={`rounded-2xl border border-[#e5e7eb] bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)] dark:border-[#222c38] dark:bg-[#121820] dark:shadow-none ${className}`}
    >
      {children}
    </div>
  );
}
