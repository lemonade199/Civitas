import React from "react";

interface NeighborhoodBgProps {
  frame: number;
  mood: "overcast" | "bright";
  panX?: number;
}

/**
 * Layered Indonesian neighborhood background (sky, drifting clouds, distant skyline,
 * terraced houses, swaying trees, sidewalk, asphalt road).
 */
export const NeighborhoodBg: React.FC<NeighborhoodBgProps> = ({
  frame,
  mood,
  panX = 0,
}) => {
  const isBright = mood === "bright";
  const skyTop = isBright ? "#7DD3FC" : "#94A3B8";
  const skyBottom = isBright ? "#FEF3C7" : "#E2E8F0";
  const skylineColor = isBright ? "#93C5FD" : "#CBD5E1";
  const hillColor = isBright ? "#86EFAC" : "#CBD5E1";
  const cloudColor = isBright ? "#FFFFFF" : "#F1F5F9";
  const sidewalkColor = isBright ? "#F1F5F9" : "#CBD5E1";
  const roadColor = isBright ? "#334155" : "#475569";

  const cloudDrift = (frame * 0.45) % 2400;
  const treeSway = Math.sin(frame * 0.04) * 2.2;

  return (
    <g>
      <defs>
        <linearGradient id={`sky-${mood}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={skyTop} />
          <stop offset="100%" stopColor={skyBottom} />
        </linearGradient>
      </defs>

      {/* Sky */}
      <rect x={0} y={0} width={1920} height={1080} fill={`url(#sky-${mood})`} />

      {/* Warm sun glow in bright mood */}
      {isBright && (
        <g transform="translate(1580, 190)">
          <circle cx={0} cy={0} r={115} fill="#FDE68A" opacity={0.45} />
          <circle cx={0} cy={0} r={68} fill="#FCD34D" opacity={0.85} />
        </g>
      )}

      {/* Drifting Clouds */}
      <g transform={`translate(${-panX * 0.12}, 0)`} opacity={isBright ? 0.92 : 0.72}>
        {[180, 680, 1240, 1760].map((cx, i) => {
          const x = ((cx + cloudDrift) % 2300) - 220;
          const y = 120 + (i % 2) * 58;
          return (
            <g key={i} transform={`translate(${x}, ${y})`}>
              <ellipse cx={0} cy={0} rx={76} ry={26} fill={cloudColor} />
              <ellipse cx={-38} cy={8} rx={48} ry={20} fill={cloudColor} />
              <ellipse cx={42} cy={10} rx={44} ry={18} fill={cloudColor} />
            </g>
          );
        })}
      </g>

      {/* Distant City Skyline */}
      <g transform={`translate(${-panX * 0.25}, 0)`} fill={skylineColor} opacity={0.75}>
        {[
          { x: -100, w: 120, h: 210 },
          { x: 40, w: 95, h: 170 },
          { x: 160, w: 140, h: 250 },
          { x: 330, w: 110, h: 185 },
          { x: 480, w: 130, h: 230 },
          { x: 640, w: 100, h: 160 },
          { x: 780, w: 150, h: 265 },
          { x: 960, w: 110, h: 195 },
          { x: 1100, w: 135, h: 225 },
          { x: 1270, w: 105, h: 175 },
          { x: 1410, w: 145, h: 245 },
          { x: 1590, w: 120, h: 205 },
          { x: 1740, w: 160, h: 255 },
          { x: 1930, w: 130, h: 210 },
          { x: 2090, w: 140, h: 190 },
        ].map((b, idx) => (
          <rect key={idx} x={b.x} y={660 - b.h} width={b.w} height={b.h} rx={6} />
        ))}
      </g>

      {/* Soft Midground Greenery */}
      <path
        d="M-200 660 Q320 600 840 650 T1920 640 L2300 660 L2300 720 L-200 720 Z"
        fill={hillColor}
        opacity={isBright ? 0.65 : 0.45}
      />

      {/* Neighborhood Houses / Shophouses */}
      <g transform={`translate(${-panX * 0.65}, 0)`}>
        {[
          { x: 60, w: 220, h: 185, wall: isBright ? "#FFFFFF" : "#E2E8F0", roof: isBright ? "#293A80" : "#64748B" },
          { x: 350, w: 240, h: 210, wall: isBright ? "#EFF6FF" : "#CBD5E1", roof: isBright ? "#0F766E" : "#475569" },
          { x: 680, w: 210, h: 175, wall: isBright ? "#FFFBEB" : "#E2E8F0", roof: isBright ? "#F39422" : "#64748B" },
          { x: 980, w: 260, h: 220, wall: isBright ? "#FFFFFF" : "#CBD5E1", roof: isBright ? "#293A80" : "#475569" },
          { x: 1320, w: 220, h: 190, wall: isBright ? "#F0FDF4" : "#E2E8F0", roof: isBright ? "#0F766E" : "#64748B" },
          { x: 1630, w: 250, h: 205, wall: isBright ? "#EFF6FF" : "#CBD5E1", roof: isBright ? "#537EC5" : "#475569" },
          { x: 1960, w: 230, h: 195, wall: isBright ? "#FFFFFF" : "#E2E8F0", roof: isBright ? "#293A80" : "#64748B" },
        ].map((h, i) => (
          <g key={i} transform={`translate(${h.x}, ${720 - h.h})`}>
            <rect x={0} y={24} width={h.w} height={h.h - 24} rx={6} fill={h.wall} stroke="#94A3B8" strokeWidth={2} />
            <polygon points={`-12,26 ${h.w / 2},-18 ${h.w + 12},26`} fill={h.roof} />
            {/* Windows */}
            <rect x={28} y={54} width={44} height={42} rx={5} fill={isBright ? "#BAE6FD" : "#94A3B8"} />
            <rect x={h.w - 72} y={54} width={44} height={42} rx={5} fill={isBright ? "#BAE6FD" : "#94A3B8"} />
            {/* Door */}
            <rect x={h.w / 2 - 22} y={h.h - 86} width={44} height={86} rx={4} fill={isBright ? "#1E293B" : "#64748B"} />
          </g>
        ))}

        {/* Neighborhood Trees */}
        {[20, 310, 625, 920, 1265, 1575, 1900, 2210].map((tx, i) => (
          <g key={i} transform={`translate(${tx}, 720)`}>
            <rect x={-7} y={-85} width={14} height={85} rx={4} fill="#78350F" />
            <g transform={`rotate(${treeSway}, 0, -85)`}>
              <circle cx={0} cy={-110} r={42} fill={isBright ? "#16A34A" : "#64748B"} />
              <circle cx={-26} cy={-94} r={28} fill={isBright ? "#22C55E" : "#94A3B8"} />
              <circle cx={26} cy={-96} r={28} fill={isBright ? "#15803D" : "#475569"} />
            </g>
          </g>
        ))}
      </g>

      {/* Sidewalk */}
      <rect x={0} y={720} width={1920} height={95} fill={sidewalkColor} />
      <line x1={0} y1={720} x2={1920} y2={720} stroke="#94A3B8" strokeWidth={3} />
      <rect x={0} y={807} width={1920} height={12} fill="#94A3B8" />

      {/* Asphalt Road */}
      <rect x={0} y={819} width={1920} height={261} fill={roadColor} />

      {/* Road Dashed Markings */}
      <g transform={`translate(${-panX}, 0)`}>
        {Array.from({ length: 16 }).map((_, idx) => (
          <rect
            key={idx}
            x={idx * 220 - 100}
            y={938}
            width={110}
            height={14}
            rx={6}
            fill={isBright ? "#F8FAFC" : "#CBD5E1"}
            opacity={isBright ? 0.9 : 0.55}
          />
        ))}
      </g>
    </g>
  );
};
