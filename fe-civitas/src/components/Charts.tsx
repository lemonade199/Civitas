import { useState } from "react";

interface DualSeriesItem {
  label: string;
  incoming: number;
  completed: number;
}

export function DualBarTrendChart({
  data,
  incomingLabel = "Laporan Masuk",
  completedLabel = "Selesai",
}: {
  data: DualSeriesItem[];
  incomingLabel?: string;
  completedLabel?: string;
}) {
  const maxVal = Math.max(
    1,
    ...data.flatMap((d) => [d.incoming, d.completed]),
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-5 text-xs text-[#4C5775]">
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-xs bg-[#293A80]" aria-hidden="true" />
          {incomingLabel}
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-xs bg-[#F39422]" aria-hidden="true" />
          {completedLabel}
        </span>
      </div>

      <div className="grid grid-cols-7 items-end gap-2 sm:gap-3 h-44 pt-4 border-b border-[#DCE3F1] pb-2">
        {data.map((d) => {
          const inHeight = Math.max(6, Math.round((d.incoming / maxVal) * 124));
          const doneHeight = Math.max(6, Math.round((d.completed / maxVal) * 124));
          return (
            <div key={d.label} className="flex flex-col items-center gap-2">
              <div className="flex items-end gap-1 h-[132px]">
                <div className="flex flex-col items-center gap-1">
                  <span className="font-mono text-[10px] text-[#4C5775] tabular-nums">
                    {d.incoming}
                  </span>
                  <div
                    className="w-3 sm:w-4 rounded-t bg-[#293A80] transition-all"
                    style={{ height: `${d.incoming === 0 ? 4 : inHeight}px` }}
                  />
                </div>
                <div className="flex flex-col items-center gap-1">
                  <span className="font-mono text-[10px] text-[#4C5775] tabular-nums">
                    {d.completed}
                  </span>
                  <div
                    className="w-3 sm:w-4 rounded-t bg-[#F39422] transition-all"
                    style={{ height: `${d.completed === 0 ? 4 : doneHeight}px` }}
                  />
                </div>
              </div>
              <span className="font-mono text-[11px] text-[#4C5775] truncate max-w-full">
                {d.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export interface HorizontalBarItem {
  label: string;
  value: number;
  suffix?: string;
  max?: number;
  tone?: "navy" | "blue" | "amber" | "green" | "red";
}

export function HorizontalBarList({ items }: { items: HorizontalBarItem[] }) {
  const maxVal = Math.max(1, ...items.map((i) => i.max ?? i.value));

  const toneClass: Record<NonNullable<HorizontalBarItem["tone"]>, string> = {
    navy: "bg-[#293A80]",
    blue: "bg-[#537EC5]",
    amber: "bg-[#F39422]",
    green: "bg-[#157A4B]",
    red: "bg-[#B42318]",
  };

  return (
    <div className="space-y-3.5">
      {items.map((item) => {
        const pct = Math.min(
          100,
          Math.max(
            item.value > 0 ? 4 : 0,
            Math.round((item.value / (item.max ?? maxVal)) * 100),
          ),
        );
        return (
          <div key={item.label} className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-[#010038] truncate">
                {item.label}
              </span>
              <span className="font-mono font-semibold text-[#293A80] tabular-nums whitespace-nowrap">
                {item.value}
                {item.suffix || ""}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#EDF1F8]">
              <div
                className={`h-full rounded-full ${toneClass[item.tone || "navy"]}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Smooth Dual-Series Area Spline Chart (Reference Hero Chart)                */
/* -------------------------------------------------------------------------- */

function buildSmoothCurvePath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? i : i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2 < points.length ? i + 2 : i + 1];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export function SmoothAreaTrendChart({
  data,
  incomingLabel = "Masuk",
  completedLabel = "Selesai",
  idPrefix = "civitas-trend",
}: {
  data: DualSeriesItem[];
  incomingLabel?: string;
  completedLabel?: string;
  idPrefix?: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 520;
  const height = 200;
  const padLeft = 32;
  const padRight = 14;
  const padTop = 18;
  const padBottom = 30;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const maxRaw = Math.max(2, ...data.flatMap((d) => [d.incoming, d.completed]));
  const yMax = Math.ceil(maxRaw / 2) * 2 + 2;
  const yTicks = [0, Math.round(yMax * 0.33), Math.round(yMax * 0.66), yMax];

  const getX = (i: number) =>
    data.length <= 1
      ? padLeft + innerW / 2
      : padLeft + (i / (data.length - 1)) * innerW;
  const getY = (val: number) => padTop + innerH - (val / yMax) * innerH;

  const inPoints = data.map((d, i) => ({ x: getX(i), y: getY(d.incoming) }));
  const donePoints = data.map((d, i) => ({ x: getX(i), y: getY(d.completed) }));

  const inLine = buildSmoothCurvePath(inPoints);
  const doneLine = buildSmoothCurvePath(donePoints);

  const baselineY = padTop + innerH;
  const inArea =
    inPoints.length > 0
      ? `${inLine} L ${inPoints[inPoints.length - 1].x} ${baselineY} L ${inPoints[0].x} ${baselineY} Z`
      : "";
  const doneArea =
    donePoints.length > 0
      ? `${doneLine} L ${donePoints[donePoints.length - 1].x} ${baselineY} L ${donePoints[0].x} ${baselineY} Z`
      : "";

  const activeIndex = hoveredIdx ?? Math.floor(data.length / 2);
  const activeDatum = data[activeIndex];

  return (
    <div className="relative w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label={`Grafik tren ${incomingLabel} dan ${completedLabel}`}
      >
        <defs>
          <linearGradient id={`${idPrefix}-in`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#293A80" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#537EC5" stopOpacity="0.02" />
          </linearGradient>
          <linearGradient id={`${idPrefix}-done`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F39422" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#F39422" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Horizontal gridlines & Y ticks */}
        {yTicks.map((tick) => {
          const y = getY(tick);
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke="#EDF1F8"
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={y + 3.5}
                textAnchor="end"
                className="fill-[#7A86A3] font-mono text-[10px]"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {/* Area Fills */}
        <path d={inArea} fill={`url(#${idPrefix}-in)`} />
        <path d={doneArea} fill={`url(#${idPrefix}-done)`} />

        {/* Smooth Stroke Lines */}
        <path
          d={inLine}
          fill="none"
          stroke="#293A80"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d={doneLine}
          fill="none"
          stroke="#F39422"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {/* Vertical Hover Guide */}
        {activeIndex >= 0 && inPoints[activeIndex] && (
          <line
            x1={inPoints[activeIndex].x}
            x2={inPoints[activeIndex].x}
            y1={padTop}
            y2={baselineY}
            stroke="#DCE3F1"
            strokeDasharray="3 3"
            strokeWidth="1"
          />
        )}

        {/* Interactive Nodes & X-Axis Labels */}
        {data.map((d, i) => {
          const isHighlight = i === activeIndex;
          return (
            <g
              key={d.label}
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              {/* Invisible wide hit strip */}
              <rect
                x={getX(i) - 24}
                y={padTop}
                width={48}
                height={innerH + padBottom}
                fill="transparent"
              />
              <circle
                cx={inPoints[i].x}
                cy={inPoints[i].y}
                r={isHighlight ? 5 : 3}
                fill="#FFFFFF"
                stroke="#293A80"
                strokeWidth={isHighlight ? 2.5 : 2}
              />
              <circle
                cx={donePoints[i].x}
                cy={donePoints[i].y}
                r={isHighlight ? 5 : 3}
                fill="#FFFFFF"
                stroke="#F39422"
                strokeWidth={isHighlight ? 2.5 : 2}
              />
              <text
                x={getX(i)}
                y={height - 6}
                textAnchor="middle"
                className={`font-mono text-[10px] ${
                  isHighlight ? "fill-[#010038] font-bold" : "fill-[#7A86A3]"
                }`}
              >
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Crisp inline hover readout */}
      {activeDatum && (
        <div className="mt-1 flex flex-wrap items-center justify-end gap-4 text-[11px] text-[#4C5775]">
          <span className="font-mono font-semibold text-[#010038]">
            {activeDatum.label}
          </span>
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <span className="h-2 w-2 rounded-full bg-[#293A80]" />
            {incomingLabel}:{" "}
            <strong className="font-mono text-[#010038]">
              {activeDatum.incoming}
            </strong>
          </span>
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <span className="h-2 w-2 rounded-full bg-[#F39422]" />
            {completedLabel}:{" "}
            <strong className="font-mono text-[#010038]">
              {activeDatum.completed}
            </strong>
          </span>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Donut Breakdown Chart (Reference Right-Column Donut)                       */
/* -------------------------------------------------------------------------- */

export interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

export function DonutBreakdownChart({
  segments,
  centerValue,
  centerLabel,
}: {
  segments: DonutSegment[];
  centerValue: string;
  centerLabel: string;
}) {
  const total = Math.max(
    1,
    segments.reduce((acc, s) => acc + s.value, 0),
  );
  const radius = 56;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;

  return (
    <div className="flex flex-col items-center justify-between gap-6">
      <div className="relative flex items-center justify-center">
        <svg viewBox="0 0 160 160" className="h-44 w-44 -rotate-90">
          <circle
            cx="80"
            cy="80"
            r={radius}
            fill="none"
            stroke="#EDF1F8"
            strokeWidth="22"
          />
          {segments.map((seg) => {
            const pct = seg.value / total;
            const dashLength = pct * circumference;
            const dashOffset = -cumulativeOffset;
            cumulativeOffset += dashLength;
            if (seg.value <= 0) return null;
            return (
              <circle
                key={seg.label}
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth="22"
                strokeDasharray={`${Math.max(0, dashLength - 1.5)} ${circumference}`}
                strokeDashoffset={dashOffset}
                className="transition-all duration-300"
              />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-display text-2xl font-extrabold text-[#010038] tabular-nums">
            {centerValue}
          </span>
          <span className="text-[11px] font-medium text-[#64748B]">
            {centerLabel}
          </span>
        </div>
      </div>

      {/* 3-column percentage legend matching reference */}
      <div className="grid w-full grid-cols-3 gap-2 border-t border-[#EDF1F8] pt-4 text-center">
        {segments.map((seg) => {
          const pct = Math.round((seg.value / total) * 100);
          return (
            <div key={seg.label} className="space-y-1">
              <p className="font-display text-xl font-extrabold text-[#010038] tabular-nums">
                {pct}
                <span className="text-xs font-semibold text-[#64748B]">%</span>
              </p>
              <div className="inline-flex items-center justify-center gap-1.5 text-[11px] font-medium text-[#4C5775]">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: seg.color }}
                />
                <span className="truncate">{seg.label}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Mini Sparklines for Gradient KPI Cards                                     */
/* -------------------------------------------------------------------------- */

export function MiniSparkBars({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  return (
    <div className="flex h-11 items-end gap-1.5" aria-hidden="true">
      {values.map((v, idx) => (
        <span
          key={idx}
          className="w-1.5 rounded-t bg-white/80"
          style={{ height: `${Math.max(18, Math.round((v / max) * 100))}%` }}
        />
      ))}
    </div>
  );
}

export function MiniSparkWave() {
  return (
    <svg
      viewBox="0 0 180 46"
      className="h-11 w-full opacity-40"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d="M0 36 C25 26, 40 34, 65 20 C90 6, 115 28, 140 16 C160 7, 170 18, 180 12 L180 46 L0 46 Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export function MiniSparkLine() {
  return (
    <svg
      viewBox="0 0 110 42"
      className="h-11 w-24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M4 32 C16 14, 28 34, 42 18 C56 4, 70 30, 84 22 C94 16, 100 10, 106 14"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeOpacity="0.88"
      />
      <circle cx="42" cy="18" r="3" fill="#FFFFFF" />
      <circle cx="84" cy="22" r="3" fill="#FFFFFF" />
    </svg>
  );
}
