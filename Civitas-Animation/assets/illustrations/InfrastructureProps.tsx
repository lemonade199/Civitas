import React from "react";

interface PropProps {
  frame: number;
  x: number;
  y: number;
  broken?: boolean;
}

/**
 * Road Pothole with warning puddle & cone (Scene 1) or clean repaired patch (Scene 5).
 */
export const PotholeProp: React.FC<PropProps> = ({ frame, x, y, broken = true }) => {
  if (!broken) {
    return (
      <g transform={`translate(${x}, ${y})`}>
        <ellipse cx={0} cy={0} rx={82} ry={20} fill="#475569" opacity={0.35} />
      </g>
    );
  }
  const ripple = Math.sin(frame * 0.14) * 3;
  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Outer crack */}
      <path
        d="M-92 4 L-64 -16 L-12 -22 L52 -15 L95 3 L62 22 L-18 26 L-68 18 Z"
        fill="#1E293B"
      />
      {/* Puddle inside */}
      <ellipse cx={2} cy={4} rx={58 + ripple} ry={12} fill="#64748B" opacity={0.65} />
      {/* Cracks */}
      <path d="M-92 4 L-122 12 M95 3 L126 -6 M20 24 L34 40" stroke="#0F172A" strokeWidth={3} strokeLinecap="round" />
      {/* Small warning cone */}
      <g transform="translate(108, -14)">
        <ellipse cx={0} cy={20} rx={18} ry={6} fill="#0F172A" opacity={0.25} />
        <polygon points="-14,18 14,18 5,-22 -5,-22" fill="#F97316" />
        <polygon points="-8,2 8,2 6,-7 -6,-7" fill="#FFFFFF" />
        <rect x={-17} y={16} width={34} height={6} rx={2} fill="#EA580C" />
      </g>
    </g>
  );
};

/**
 * Streetlight: flickering & tilted in Scene 1, warm glowing in Scene 5.
 */
export const StreetlightProp: React.FC<PropProps> = ({ frame, x, y, broken = true }) => {
  const flicker = broken ? (Math.sin(frame * 0.9) > 0.35 ? 0.85 : 0.12) : 0.9;
  const tilt = broken ? 9 : 0;

  return (
    <g transform={`translate(${x}, ${y}) rotate(${tilt})`}>
      <rect x={-10} y={-8} width={20} height={12} rx={3} fill="#334155" />
      <rect x={-5} y={-285} width={10} height={280} rx={4} fill="#475569" />
      <path d="M0 -282 Q0 -308 32 -308 L78 -308" fill="none" stroke="#475569" strokeWidth={9} strokeLinecap="round" />
      {/* Lamp head */}
      <rect x={64} y={-314} width={44} height={14} rx={6} fill="#1E293B" />
      {/* Light cone */}
      <polygon
        points="68,-300 104,-300 155,-40 15,-40"
        fill={broken ? "#FDE047" : "#FEF08A"}
        opacity={flicker * 0.28}
      />
      <ellipse cx={86} cy={-299} rx={16} ry={5} fill="#FEF08A" opacity={flicker} />
      {/* Sparks when broken */}
      {broken && frame % 18 < 6 && (
        <g transform="translate(86, -292)" stroke="#FCA311" strokeWidth={2.5} strokeLinecap="round">
          <line x1={-6} y1={4} x2={-16} y2={14} />
          <line x1={6} y1={5} x2={15} y2={16} />
          <line x1={0} y1={7} x2={2} y2={20} />
        </g>
      )}
    </g>
  );
};

/**
 * Public Park Bench & Trash Bin: damaged in Scene 1, clean & intact in Scene 5.
 */
export const PublicFacilityProp: React.FC<PropProps> = ({ x, y, broken = true }) => {
  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Bench */}
      <g transform="translate(-45, 0)">
        <rect x={-55} y={-36} width={10} height={36} fill="#334155" />
        <rect x={45} y={-36} width={10} height={36} fill="#334155" />
        <rect x={-64} y={-44} width={128} height={12} rx={3} fill={broken ? "#92400E" : "#B45309"} />
        <g transform={broken ? "rotate(-6, 0, -68)" : ""}>
          <rect x={-62} y={-78} width={124} height={11} rx={3} fill={broken ? "#78350F" : "#D97706"} />
          <rect x={-62} y={-62} width={broken ? 78 : 124} height={10} rx={3} fill={broken ? "#92400E" : "#D97706"} />
        </g>
      </g>

      {/* Public Trash Bin */}
      <g transform={`translate(76, 0) rotate(${broken ? 11 : 0})`}>
        <rect x={-18} y={-54} width={36} height={54} rx={5} fill={broken ? "#64748B" : "#0F766E"} />
        <rect x={-21} y={-60} width={42} height={8} rx={3} fill={broken ? "#475569" : "#115E59"} />
        {broken && (
          <>
            <circle cx={-8} cy={-66} r={7} fill="#94A3B8" />
            <circle cx={8} cy={-64} r={6} fill="#CBD5E1" />
            <rect x={-26} y={-8} width={14} height={8} rx={2} fill="#94A3B8" transform="rotate(-18 -20 -4)" />
          </>
        )}
      </g>
    </g>
  );
};
