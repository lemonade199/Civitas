import React from "react";

export type CitizenPose =
  | "walk"
  | "confused"
  | "holdingPhone"
  | "pointing"
  | "happy"
  | "wave";

export type CitizenExpression =
  | "neutral"
  | "concerned"
  | "confused"
  | "hopeful"
  | "smiling";

interface CitizenCharacterProps {
  frame: number;
  pose?: CitizenPose;
  expression?: CitizenExpression;
  facing?: "right" | "left";
  walkSpeed?: number;
  scale?: number;
  x?: number;
  y?: number;
}

/**
 * Raka — Consistent 2D flat vector protagonist across all 5 scenes.
 * Origin (0, 0) is bottom-center of shoes so placement on sidewalks/floors is exact.
 */
export const CitizenCharacter: React.FC<CitizenCharacterProps> = ({
  frame,
  pose = "walk",
  expression = "neutral",
  facing = "right",
  walkSpeed = 0.22,
  scale = 1,
  x = 0,
  y = 0,
}) => {
  const isWalking = pose === "walk";
  const phase = frame * walkSpeed;

  // Articulated limb angles
  const legSwing = isWalking ? Math.sin(phase) * 26 : 0;
  const armSwing = isWalking ? Math.sin(phase) * 22 : 0;
  const walkBob = isWalking ? Math.abs(Math.sin(phase)) * -6 : Math.sin(frame * 0.08) * -1.5;

  // Natural eye blink every ~105 frames (3.5s)
  const blinkCycle = frame % 105;
  const isBlinking = blinkCycle >= 98 && blinkCycle <= 102;

  // Head tilt & subtle expression motion
  const headTilt =
    pose === "confused"
      ? Math.sin(frame * 0.1) * 5 - 4
      : pose === "happy" || pose === "wave"
        ? Math.sin(frame * 0.09) * 3
        : 0;

  // Arm angles per pose
  let leftArmAngle = isWalking ? -armSwing : 8;
  let rightArmAngle = isWalking ? armSwing : -8;

  if (pose === "confused") {
    leftArmAngle = 32 + Math.sin(frame * 0.12) * 5;
    rightArmAngle = -135 + Math.sin(frame * 0.15) * 6; // hand raised near head/chin
  } else if (pose === "holdingPhone") {
    leftArmAngle = 12;
    rightArmAngle = -58 + Math.sin(frame * 0.07) * 2;
  } else if (pose === "pointing") {
    leftArmAngle = 10;
    rightArmAngle = -85 + Math.sin(frame * 0.1) * 3;
  } else if (pose === "wave") {
    leftArmAngle = 14;
    rightArmAngle = -145 + Math.sin(frame * 0.25) * 18;
  } else if (pose === "happy") {
    leftArmAngle = 18 + Math.sin(frame * 0.1) * 4;
    rightArmAngle = -22 - Math.sin(frame * 0.1) * 4;
  }

  const flip = facing === "left" ? -1 : 1;

  // Eyebrow and mouth shapes
  const browYOffset = expression === "concerned" || expression === "confused" ? -2 : 0;
  const browTilt = expression === "concerned" ? 12 : expression === "confused" ? -10 : 0;

  return (
    <g transform={`translate(${x}, ${y}) scale(${scale * flip}, ${scale})`}>
      {/* Soft ground shadow */}
      <ellipse cx={0} cy={2} rx={34} ry={7} fill="#0F172A" opacity={0.14} />

      <g transform={`translate(0, ${walkBob})`}>
        {/* Back Arm (Left) */}
        <g transform={`translate(-8, -126) rotate(${leftArmAngle})`}>
          <rect x={-7} y={0} width={14} height={48} rx={7} fill="#1E2B64" />
          <circle cx={0} cy={51} r={7} fill="#E8B490" />
        </g>

        {/* Back Leg (Left) */}
        <g transform={`translate(-8, -68) rotate(${-legSwing})`}>
          <rect x={-8} y={0} width={16} height={58} rx={7} fill="#0F172A" />
          <path d="M-9 54 H13 C16 54 18 58 18 64 H-10 Z" fill="#334155" />
        </g>

        {/* Front Leg (Right) */}
        <g transform={`translate(8, -68) rotate(${legSwing})`}>
          <rect x={-8} y={0} width={16} height={58} rx={7} fill="#1E293B" />
          <path d="M-9 54 H14 C17 54 19 58 19 64 H-10 Z" fill="#475569" />
        </g>

        {/* Torso — Smart-casual Civic Navy Jacket over crisp white shirt */}
        <g transform="translate(0, -136)">
          <path
            d="M-22 6 C-22 -2 -14 -6 0 -6 C14 -6 22 -2 22 6 L25 70 C25 74 20 76 0 76 C-20 76 -25 74 -25 70 Z"
            fill="#293A80"
          />
          {/* White shirt V-opening */}
          <path d="M-7 -4 L0 26 L7 -4 Z" fill="#FFFFFF" />
          {/* Subtle amber lapel pin */}
          <circle cx={12} cy={18} r={3.5} fill="#F39422" />
        </g>

        {/* Neck & Head */}
        <g transform={`translate(0, -142) rotate(${headTilt})`}>
          <rect x={-6} y={-10} width={12} height={14} rx={5} fill="#DDA47E" />
          {/* Face */}
          <circle cx={0} cy={-30} r={24} fill="#E8B490" />
          {/* Ear */}
          <circle cx={-23} cy={-29} r={5} fill="#DDA47E" />
          {/* Modern neat dark hair */}
          <path
            d="M-24 -32 C-25 -52 -10 -58 6 -56 C20 -54 25 -42 23 -31 C19 -38 11 -42 0 -41 C-10 -41 -17 -37 -24 -32 Z"
            fill="#1E1B4B"
          />
          {/* Eyes */}
          {isBlinking ? (
            <>
              <line x1={3} y1={-31} x2={9} y2={-31} stroke="#0F172A" strokeWidth={2.2} strokeLinecap="round" />
              <line x1={14} y1={-31} x2={20} y2={-31} stroke="#0F172A" strokeWidth={2.2} strokeLinecap="round" />
            </>
          ) : (
            <>
              <circle cx={6} cy={-31} r={2.6} fill="#0F172A" />
              <circle cx={17} cy={-31} r={2.6} fill="#0F172A" />
              <circle cx={7} cy={-32} r={0.9} fill="#FFFFFF" />
              <circle cx={18} cy={-32} r={0.9} fill="#FFFFFF" />
            </>
          )}
          {/* Eyebrows */}
          <line
            x1={2}
            y1={-38 + browYOffset}
            x2={10}
            y2={-38 + browYOffset - browTilt * 0.15}
            stroke="#1E1B4B"
            strokeWidth={2.2}
            strokeLinecap="round"
          />
          <line
            x1={13}
            y1={-38 + browYOffset - browTilt * 0.15}
            x2={21}
            y2={-38 + browYOffset}
            stroke="#1E1B4B"
            strokeWidth={2.2}
            strokeLinecap="round"
          />
          {/* Mouth */}
          {expression === "smiling" || expression === "hopeful" ? (
            <path
              d="M6 -20 Q12 -15 18 -20"
              fill="none"
              stroke="#7C2D12"
              strokeWidth={2.4}
              strokeLinecap="round"
            />
          ) : expression === "concerned" || expression === "confused" ? (
            <path
              d="M7 -18 Q12 -22 17 -18"
              fill="none"
              stroke="#7C2D12"
              strokeWidth={2.2}
              strokeLinecap="round"
            />
          ) : (
            <line x1={7} y1={-19} x2={16} y2={-19} stroke="#7C2D12" strokeWidth={2.2} strokeLinecap="round" />
          )}
        </g>

        {/* Front Arm (Right) */}
        <g transform={`translate(10, -126) rotate(${rightArmAngle})`}>
          <rect x={-7} y={0} width={14} height={48} rx={7} fill="#354899" />
          <circle cx={0} cy={51} r={7} fill="#E8B490" />
          {pose === "holdingPhone" && (
            <g transform="translate(2, 42) rotate(16)">
              <rect x={-4} y={-14} width={12} height={22} rx={3} fill="#0F172A" />
              <rect x={-2} y={-11} width={8} height={15} rx={1.5} fill="#537EC5" />
            </g>
          )}
        </g>
      </g>
    </g>
  );
};
