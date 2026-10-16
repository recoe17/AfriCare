import { useId } from "react";

export function Logo({
  size = 42,
  wordmark = true,
  wordmarkClassName = "text-foreground",
  accentClassName = "text-brand",
}: {
  size?: number;
  wordmark?: boolean;
  wordmarkClassName?: string;
  accentClassName?: string;
}) {
  const id = useId().replace(/:/g, "");
  return (
    <span className="inline-flex items-center gap-3">
      <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="AfriCare">
        <defs>
          <linearGradient id={`${id}-mark`} x1="8" y1="4" x2="58" y2="62" gradientUnits="userSpaceOnUse">
            <stop stopColor="#14956a" />
            <stop offset="1" stopColor="#08382b" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="18" fill={`url(#${id}-mark)`} />
        <path
          className="logo-trace"
          d="M11 35h8.5l4.2-11 6.6 21 5.4-15 4.2 5H53"
          fill="none"
          stroke="#f4fff9"
          strokeWidth="3.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="48" cy="18" r="4.2" fill="#b7f3d4" />
      </svg>
      {wordmark ? (
        <span className={`font-[family-name:var(--font-display)] text-[1.35rem] leading-none font-semibold tracking-tight ${wordmarkClassName}`}>
          Afri<span className={accentClassName}>Care</span>
        </span>
      ) : null}
    </span>
  );
}
