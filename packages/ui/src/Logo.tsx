export interface LogoProps {
  inverted?: boolean;
  subtitle?: string;
}

export function Logo({ inverted = false, subtitle }: LogoProps) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width="26"
        height="26"
        viewBox="0 0 28 28"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="28"
          height="28"
          rx="8"
          fill={inverted ? "#14b8a6" : "#0f766e"}
        />
        <circle cx="9" cy="8.5" r="2.2" fill="#ffffff" />
        <circle cx="9" cy="19.5" r="2.2" fill="#ffffff" />
        <circle cx="19" cy="12" r="2.2" fill="#ffffff" />
        <path
          d="M9 10.7V17.3M9 17C14 17 14 12 16.8 12"
          stroke="#ffffff"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
      <span className="flex flex-col leading-none">
        <span
          className={`text-[15px] font-semibold tracking-tight ${
            inverted ? "text-white" : "text-stone-900"
          }`}
        >
          Branchink
        </span>
        {subtitle ? (
          <span
            className={`mt-0.5 text-[10px] font-medium uppercase tracking-[0.14em] ${
              inverted ? "text-teal-300" : "text-teal-700"
            }`}
          >
            {subtitle}
          </span>
        ) : null}
      </span>
    </span>
  );
}
