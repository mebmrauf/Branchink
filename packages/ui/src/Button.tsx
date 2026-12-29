import type { ButtonHTMLAttributes } from "react";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "sm" | "md";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-[#0f766e] text-white border-[#0f766e] shadow-[0_1px_2px_rgba(15,23,42,0.12)] hover:bg-[#0d625b] hover:border-[#0d625b] dark:bg-[#14b8a6] dark:text-[#042f2e] dark:border-[#14b8a6] dark:hover:bg-[#2dd4bf] dark:hover:border-[#2dd4bf]",
  secondary:
    "bg-white text-[#111827] border-[#e2e5ea] shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:bg-[#f3f4f6] hover:border-[#cfd5dd] dark:bg-[#161e27] dark:text-[#e5e7eb] dark:border-[#2a3441] dark:hover:bg-[#1e2936] dark:hover:border-[#394657]",
  ghost:
    "bg-transparent text-[#4b5563] border-transparent hover:bg-[#eef0f3] hover:text-[#111827] dark:text-[#94a3b8] dark:hover:bg-[#1a222d] dark:hover:text-[#f3f4f6]",
  danger:
    "bg-[#be123c] text-white border-[#be123c] hover:bg-[#9f1239] dark:bg-[#e11d48] dark:border-[#e11d48] dark:hover:bg-[#f43f5e]",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-[38px] px-3.5 py-1.5 text-xs sm:min-h-[34px]",
  md: "min-h-[44px] px-4.5 py-2.5 text-sm sm:min-h-[40px]",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border font-semibold transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap dark:focus-visible:ring-[#2dd4bf] dark:focus-visible:ring-offset-[#0b0f14] ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    />
  );
}
