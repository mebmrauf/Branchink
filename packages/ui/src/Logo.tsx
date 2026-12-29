export interface LogoProps {
  inverted?: boolean;
  subtitle?: string;
}

/**
 * BranchInk brand mark: a geometric fountain pen nib whose breather hole and
 * ink slit fork into a subtle version-control branch.
 */
export function Logo({ inverted = false, subtitle }: LogoProps) {
  const bg = inverted ? "#101418" : "#f7f5f0";
  const border = inverted ? "#2f3a47" : "#d6d1c7";
  const nibFill = inverted ? "#f7f5f0" : "#134e4a";
  const branchAccent = inverted ? "#d97706" : bg;

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width="30"
        height="30"
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="0.75" y="0.75" width="34.5" height="34.5" rx="8" fill={bg} stroke={border} strokeWidth="1.5" />
        {/* Fountain pen nib silhouette */}
        <path
          d="M18 5.5L26.2 18.2C24.2 22.1 22.9 25.8 22.4 29.5H13.6C13.1 25.8 11.8 22.1 9.8 18.2L18 5.5Z"
          fill={nibFill}
        />
        {/* Negative-space ink slit + breather hole + branch fork */}
        <path
          d="M18 5.5V29.5"
          stroke={bg}
          strokeWidth="1.5"
          strokeLinecap="butt"
        />
        <circle cx="18" cy="21.4" r="2.2" fill={bg} />
        <path
          d="M18 18.8L21.5 15.3"
          stroke={bg}
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <circle cx="21.8" cy="15" r="1.7" fill={branchAccent} />
      </svg>
      <span className="flex flex-col leading-none">
        <span
          className={`text-[15px] font-bold tracking-[-0.02em] ${
            inverted ? "text-[#f7f5f0]" : "text-[#14181c] dark:text-[#f7f5f0]"
          }`}
        >
          BranchInk
        </span>
        {subtitle ? (
          <span
            className={`mt-1 text-[9.5px] font-semibold uppercase tracking-[0.16em] ${
              inverted ? "text-[#2dd4bf]" : "text-[#134e4a] dark:text-[#2dd4bf]"
            }`}
          >
            {subtitle}
          </span>
        ) : null}
      </span>
    </span>
  );
}
