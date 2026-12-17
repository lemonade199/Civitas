import React from "react";

interface OfficerCharacterProps {
  frame: number;
  pose?: "idle" | "working" | "wave";
  facing?: "left" | "right";
  scale?: number;
  x?: number;
  y?: number;
}

/**
 * Public Service Officer — Consistent 2D flat vector officer in teal-navy civic uniform.
 */
export const OfficerCharacter: React.FC<OfficerCharacterProps> = ({
  frame,
  pose = "idle",
  facing = "left",
  scale = 1,
  x = 0,
  y = 0,
}) => {
  const bob = Math.sin(frame * 0.07) * -1.5;
  const blinkCycle = frame % 120;
  const isBlinking = blinkCycle >= 113 && blinkCycle <= 117;
  const flip = facing === "left" ? -1 : 1;

  const rightArmAngle =
    pose === "wave"
      ? -142 + Math.sin(frame * 0.24) * 16
      : pose === "working"
        ? -54 + Math.sin(frame * 0.1) * 4
        : -14;

  return (
    <g transform={`translate(${x}, ${y}) scale(${scale * flip}, ${scale})`}>
      <ellipse cx={0} cy={2} rx={34} ry={7} fill="#0F172A" opacity={0.14} />

      <g transform={`translate(0, ${bob})`}>
        {/* Back Arm */}
        <g transform="translate(-8, -126) rotate(10)">
          <rect x={-7} y={0} width={14} height={48} rx={7} fill="#0D5C56" />
          <circle cx={0} cy={51} r={7} fill="#E5AE8A" />
        </g>

        {/* Legs */}
        <rect x={-16} y={-68} width={15} height={60} rx={7} fill="#0F2A4A" />
        <rect x={2} y={-68} width={15} height={60} rx={7} fill="#163961" />
        <path d="M-17 -12 H4 C7 -12 8 -8 8 -2 H-18 Z" fill="#1E293B" />
        <path d="M1 -12 H22 C25 -12 26 -8 26 -2 H0 Z" fill="#334155" />

        {/* Torso — Civic Teal Uniform */}
        <g transform="translate(0, -136)">
          <path
            d="M-22 6 C-22 -2 -14 -6 0 -6 C14 -6 22 -2 22 6 L24 70 C24 74 18 76 0 76 C-18 76 -24 74 -24 70 Z"
            fill="#0F766E"
          />
          <path d="M-6 -4 L0 18 L6 -4 Z" fill="#FFFFFF" />
          {/* Official ID Badge */}
          <rect x={7} y={14} width={10} height={13} rx={2} fill="#F8FAFC" />
          <rect x={9} y={16} width={6} height={4} rx={1} fill="#F39422" />
        </g>

        {/* Head */}
        <g transform="translate(0, -142)">
          <rect x={-6} y={-10} width={12} height={14} rx={5} fill="#D99E79" />
          <circle cx={0} cy={-30} r={24} fill="#E5AE8A" />
          <circle cx={-23} cy={-29} r={5} fill="#D99E79" />
          <path
            d="M-24 -32 C-24 -52 -8 -57 8 -55 C21 -53 25 -42 22 -31 C16 -38 8 -41 -2 -41 C-12 -40 -18 -36 -24 -32 Z"
            fill="#1E293B"
          />
          {isBlinking ? (
            <>
              <line x1={3} y1={-31} x2={9} y2={-31} stroke="#0F172A" strokeWidth={2.2} strokeLinecap="round" />
              <line x1={14} y1={-31} x2={20} y2={-31} stroke="#0F172A" strokeWidth={2.2} strokeLinecap="round" />
            </>
          ) : (
            <>
              <circle cx={6} cy={-31} r={2.5} fill="#0F172A" />
              <circle cx={17} cy={-31} r={2.5} fill="#0F172A" />
            </>
          )}
          <path d="M6 -20 Q12 -15 18 -20" fill="none" stroke="#7C2D12" strokeWidth={2.3} strokeLinecap="round" />
        </g>

        {/* Front Arm */}
        <g transform={`translate(10, -126) rotate(${rightArmAngle})`}>
          <rect x={-7} y={0} width={14} height={48} rx={7} fill="#148F85" />
          <circle cx={0} cy={51} r={7} fill="#E5AE8A" />
          {pose === "working" && (
            <g transform="translate(4, 42) rotate(12)">
              <rect x={-3} y={-16} width={16} height={24} rx={3} fill="#0F2A4A" />
              <rect x={-1} y={-13} width={12} height={18} rx={1.5} fill="#E0F2FE" />
            </g>
          )}
        </g>
      </g>
    </g>
  );
};
