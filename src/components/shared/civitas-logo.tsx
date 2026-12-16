import { useId } from "react";
import { cn } from "@/lib/utils/cn";

interface CivitasLogoProps {
  size?: number;
  variant?: "default" | "light";
  className?: string;
}

export function CivitasLogo({
  size = 32,
  variant = "default",
  className,
}: CivitasLogoProps) {
  const gradId = useId();
  const isLight = variant === "light";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      {!isLight && (
        <defs>
          <linearGradient
            id={gradId}
            x1="10"
            y1="4"
            x2="54"
            y2="60"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#1E3A8A" />
            <stop offset="55%" stopColor="#010038" />
            <stop offset="100%" stopColor="#05081F" />
          </linearGradient>
        </defs>
      )}
      <rect
        width="64"
        height="64"
        rx="15"
        fill={isLight ? "#FCA311" : `url(#${gradId})`}
      />
      <rect
        x="1.25"
        y="1.25"
        width="61.5"
        height="61.5"
        rx="13.75"
        stroke={isLight ? "#010038" : "#FFFFFF"}
        strokeOpacity={isLight ? 0.14 : 0.14}
        strokeWidth="1.5"
      />
      <path
        d="M32 10L50 17.5V31.5C50 43.2 42.2 52.6 32 55.5C21.8 52.6 14 43.2 14 31.5V17.5L32 10Z"
        fill={isLight ? "#14213D" : "#293A80"}
        fillOpacity={isLight ? 0.12 : 0.38}
        stroke={isLight ? "#010038" : "#FFFFFF"}
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <path
        d="M37.5 24.5C35.8 22.8 33.4 22 30.8 22.3C25.9 22.9 22.5 27.2 22.5 32.1C22.5 37.3 26.6 41.5 31.8 41.5C34.4 41.5 36.7 40.5 38.4 38.8"
        stroke={isLight ? "#010038" : "#FFFFFF"}
        strokeWidth="3.4"
        strokeLinecap="round"
      />
      <path
        d="M29.5 32.2L33.4 36.1L42.2 26.8"
        stroke={isLight ? "#FFFFFF" : "#FCA311"}
        strokeWidth="3.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx="44.5"
        cy="20.5"
        r="2.6"
        fill={isLight ? "#FFFFFF" : "#FCA311"}
      />
    </svg>
  );
}
