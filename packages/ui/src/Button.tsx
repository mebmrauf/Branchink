import type { ButtonHTMLAttributes } from "react";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "sm" | "md";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-[#134e4a] text-[#f7f5f0] hover:bg-[#0f3f3c] border-[#134e4a] shadow-[0_1px_2px_rgba(20,24,28,0.12)]",
  secondary:
    "bg-white text-[#14181c] border-[#d6d1c7] hover:bg-[#efece6] hover:border-[#c6c0b4]",
  ghost:
    "bg-transparent text-[#52524e] border-transparent hover:bg-[#efece6] hover:text-[#14181c]",
  danger:
    "bg-[#881337] text-white border-[#881337] hover:bg-[#70102d]",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-[36px] px-3 py-1.5 text-xs sm:min-h-[32px]",
  md: "min-h-[42px] px-4 py-2 text-sm sm:min-h-[40px]",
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
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border font-medium transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#134e4a] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 whitespace-nowrap ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    />
  );
}
