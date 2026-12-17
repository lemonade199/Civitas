import React from "react";

interface SupportingCitizenProps {
  frame: number;
  variant?: "woman" | "elder";
  facing?: "left" | "right";
  scale?: number;
  x?: number;
  y?: number;
}

/**
 * Supporting neighborhood residents for community & ecosystem scenes.
 */
export const SupportingCitizen: React.FC<SupportingCitizenProps> = ({
  frame,
  variant = "woman",
  facing = "right",
  scale = 1,
  x = 0,
  y = 0,
}) => {
  const bob = Math.sin(frame * 0.09 + (variant === "woman" ? 1 : 2)) * -2;
  const flip = facing === "left" ? -1 : 1;

  const jacketColor = variant === "woman" ? "#537EC5" : "#475569";
  const hairColor = variant === "woman" ? "#312E81" : "#94A3B8";
  const accentColor = variant === "woman" ? "#FCA311" : "#0F766E";

  return (
    <g transform={`translate(${x}, ${y}) scale(${scale * flip}, ${scale})`}>
      <ellipse cx={0} cy={2} rx={30} ry={6} fill="#0F172A" opacity={0.12} />
      <g transform={`translate(0, ${bob})`}>
        <rect x={-14} y={-64} width={13} height={56} rx={6} fill="#1E293B" />
        <rect x={2} y={-64} width={13} height={56} rx={6} fill="#334155" />
        <path
          d="M-20 -128 C-20 -135 -12 -139 0 -139 C12 -139 20 -135 20 -128 L22 -64 C22 -60 16 -58 0 -58 C-16 -58 -22 -60 -22 -64 Z"
          fill={jacketColor}
        />
        <circle cx={0} cy={-166} r={22} fill="#E8B490" />
        {variant === "woman" ? (
          <path
            d="M-23 -168 C-25 -188 -8 -194 8 -192 C22 -189 25 -174 22 -162 C18 -172 10 -176 0 -176 C-12 -176 -18 -171 -23 -168 Z"
            fill={hairColor}
          />
        ) : (
          <path
            d="M-22 -172 C-22 -188 -6 -192 8 -190 C20 -188 23 -177 21 -169 C14 -175 4 -177 -8 -176 C-14 -175 -18 -173 -22 -172 Z"
            fill={hairColor}
          />
        )}
        <circle cx={6} cy={-167} r={2.3} fill="#0F172A" />
        <circle cx={15} cy={-167} r={2.3} fill="#0F172A" />
        <path d="M5 -157 Q11 -152 17 -157" fill="none" stroke="#7C2D12" strokeWidth={2.2} strokeLinecap="round" />
        <circle cx={-10} cy={-114} r={4} fill={accentColor} />
        <g transform={`translate(10, -124) rotate(${-18 + Math.sin(frame * 0.14) * 6})`}>
          <rect x={-6} y={0} width={12} height={44} rx={6} fill={jacketColor} />
          <circle cx={0} cy={46} r={6} fill="#E8B490" />
        </g>
      </g>
    </g>
  );
};
