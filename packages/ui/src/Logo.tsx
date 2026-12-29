export interface LogoProps {
  inverted?: boolean;
  subtitle?: string;
  compactMobile?: boolean;
}

/**
 * BranchInk brand mark: a geometric fountain pen nib whose breather hole and
 * ink slit fork into a subtle version-control branch.
 */
export function Logo({ inverted = false, subtitle, compactMobile = false }: LogoProps) {
  const bg = inverted ? "#0b0f14" : "#f8f9f7";
  const border = inverted ? "#2a3441" : "#d1d5db";
  const nibFill = inverted ? "#f3f4f6" : "#0f766e";
  const branchAccent = inverted ? "#f59e0b" : bg;

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width="32"
        height="32"
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="0.75" y="0.75" width="34.5" height="34.5" rx="9" fill={bg} stroke={border} strokeWidth="1.5" />
        <path
          d="M18 5.5L26.2 18.2C24.2 22.1 22.9 25.8 22.4 29.5H13.6C13.1 25.8 11.8 22.1 9.8 18.2L18 5.5Z"
          fill={nibFill}
        />
        <path d="M18 5.5V29.5" stroke={bg} strokeWidth="1.5" strokeLinecap="butt" />
        <circle cx="18" cy="21.4" r="2.2" fill={bg} />
        <path d="M18 18.8L21.5 15.3" stroke={bg} strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="21.8" cy="15" r="1.7" fill={branchAccent} />
      </svg>
      <span
        className={`${compactMobile ? "hidden min-[440px]:flex" : "flex"} flex-col leading-none`}
      >
        <span
          className={`text-[15px] sm:text-[15.5px] font-bold tracking-[-0.025em] ${
            inverted ? "text-[#f3f4f6]" : "text-[#111827] dark:text-[#f3f4f6]"
          }`}
        >
          BranchInk
        </span>
        {subtitle ? (
          <span
            className={`hidden sm:block mt-1 text-[9.5px] font-semibold uppercase tracking-[0.14em] ${
              inverted ? "text-[#5eead4]" : "text-[#0f766e] dark:text-[#2dd4bf]"
            }`}
          >
            {subtitle}
          </span>
        ) : null}
      </span>
    </span>
  );
}
