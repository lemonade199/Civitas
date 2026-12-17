import React from "react";
import { CIVITAS_THEME } from "../../src/theme";

interface AgencyCardProps {
  x: number;
  y: number;
  title: string;
  subtitle?: string;
  accent?: string;
  badgeText?: string;
  badgeColor?: string;
  opacity?: number;
  scale?: number;
}

export const AgencyCard: React.FC<AgencyCardProps> = ({
  x,
  y,
  title,
  subtitle,
  accent = CIVITAS_THEME.colors.navy,
  badgeText,
  badgeColor = CIVITAS_THEME.colors.amber,
  opacity = 1,
  scale = 1,
}) => {
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`} opacity={opacity}>
      {/* Card shadow */}
      <rect x={-154} y={-40} width={316} height={88} rx={16} fill="#0F172A" opacity={0.07} />
      {/* Card surface */}
      <rect
        x={-158}
        y={-44}
        width={316}
        height={88}
        rx={16}
        fill={CIVITAS_THEME.colors.surface}
        stroke={CIVITAS_THEME.colors.border}
        strokeWidth={2}
      />
      {/* Left accent bar */}
      <rect x={-158} y={-44} width={10} height={88} rx={5} fill={accent} />
      {/* Building icon */}
      <g transform="translate(-126, -16)">
        <rect x={0} y={6} width={28} height={24} rx={3} fill={accent} opacity={0.14} />
        <polygon points="-2,8 14,-4 30,8" fill={accent} />
        <rect x={6} y={12} width={5} height={7} rx={1} fill={accent} />
        <rect x={17} y={12} width={5} height={7} rx={1} fill={accent} />
        <rect x={11} y={22} width={6} height={8} rx={1} fill={accent} />
      </g>
      {/* Text */}
      <text
        x={-84}
        y={-4}
        fontFamily={CIVITAS_THEME.fonts.display}
        fontSize={19}
        fontWeight={700}
        fill={CIVITAS_THEME.colors.ink}
      >
        {title}
      </text>
      {subtitle && (
        <text
          x={-84}
          y={20}
          fontFamily={CIVITAS_THEME.fonts.sans}
          fontSize={14}
          fontWeight={500}
          fill={CIVITAS_THEME.colors.muted}
        >
          {subtitle}
        </text>
      )}
      {badgeText && (
        <g transform="translate(142, -36)">
          <circle cx={0} cy={0} r={16} fill={badgeColor} />
          <text
            x={0}
            y={6}
            textAnchor="middle"
            fontFamily={CIVITAS_THEME.fonts.display}
            fontSize={18}
            fontWeight={800}
            fill="#FFFFFF"
          >
            {badgeText}
          </text>
        </g>
      )}
    </g>
  );
};

interface SmartphoneMockupProps {
  x: number;
  y: number;
  scale?: number;
  mode: "submit" | "track";
  progressStep?: number; // 0..3
}

export const SmartphoneMockup: React.FC<SmartphoneMockupProps> = ({
  x,
  y,
  scale = 1,
  mode,
  progressStep = 3,
}) => {
  const steps = ["Terkirim", "Diarahkan", "Diproses", "Selesai"];

  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      {/* Phone shadow */}
      <rect x={-112} y={-204} width={236} height={424} rx={34} fill="#0F172A" opacity={0.14} />
      {/* Phone outer bezel */}
      <rect x={-118} y={-210} width={236} height={420} rx={32} fill="#0F172A" />
      {/* Screen */}
      <rect x={-106} y={-196} width={212} height={392} rx={24} fill="#F8FAFC" />
      {/* Dynamic Island / Notch */}
      <rect x={-34} y={-188} width={68} height={12} rx={6} fill="#0F172A" />

      {/* App Header */}
      <rect x={-106} y={-196} width={212} height={64} rx={24} fill={CIVITAS_THEME.colors.navy} />
      <rect x={-106} y={-158} width={212} height={26} fill={CIVITAS_THEME.colors.navy} />
      <text
        x={0}
        y={-148}
        textAnchor="middle"
        fontFamily={CIVITAS_THEME.fonts.display}
        fontSize={18}
        fontWeight={800}
        fill="#FFFFFF"
        letterSpacing={1}
      >
        CIVITAS
      </text>

      {mode === "submit" ? (
        <g transform="translate(0, -108)">
          <text
            x={-88}
            y={0}
            fontFamily={CIVITAS_THEME.fonts.display}
            fontSize={15}
            fontWeight={700}
            fill={CIVITAS_THEME.colors.ink}
          >
            Buat Laporan Baru
          </text>
          {/* Photo upload preview */}
          <rect x={-88} y={14} width={176} height={82} rx={10} fill="#E2E8F0" stroke="#CBD5E1" strokeWidth={1.5} />
          <circle cx={-48} cy={44} r={12} fill="#94A3B8" />
          <polygon points="-76,84 -30,44 6,72 36,52 76,84" fill="#64748B" />
          {/* Category & location pills */}
          <rect x={-88} y={110} width={176} height={30} rx={8} fill="#FFFFFF" stroke="#CBD5E1" />
          <text x={-76} y={130} fontFamily={CIVITAS_THEME.fonts.sans} fontSize={12} fill={CIVITAS_THEME.colors.navy} fontWeight={600}>
            Jalan & Fasilitas Umum
          </text>
          <rect x={-88} y={150} width={176} height={30} rx={8} fill="#FFFFFF" stroke="#CBD5E1" />
          <text x={-76} y={170} fontFamily={CIVITAS_THEME.fonts.sans} fontSize={12} fill={CIVITAS_THEME.colors.muted}>
            Jl. Merdeka, Kel. Sukamaju
          </text>
          {/* Submit Button */}
          <rect x={-88} y={202} width={176} height={42} rx={10} fill={CIVITAS_THEME.colors.amber} />
          <text
            x={0}
            y={228}
            textAnchor="middle"
            fontFamily={CIVITAS_THEME.fonts.display}
            fontSize={15}
            fontWeight={700}
            fill="#FFFFFF"
          >
            Kirim Laporan
          </text>
        </g>
      ) : (
        <g transform="translate(0, -108)">
          <text
            x={-88}
            y={0}
            fontFamily={CIVITAS_THEME.fonts.display}
            fontSize={15}
            fontWeight={700}
            fill={CIVITAS_THEME.colors.ink}
          >
            Pantau Status Laporan
          </text>
          <rect x={-88} y={14} width={176} height={34} rx={8} fill="#EFF6FF" stroke="#BFDBFE" />
          <text x={0} y={36} textAnchor="middle" fontFamily={CIVITAS_THEME.fonts.mono} fontSize={13} fontWeight={700} fill={CIVITAS_THEME.colors.navy}>
            #CVT-2026-0482
          </text>

          {/* Timeline steps */}
          {steps.map((label, idx) => {
            const active = idx <= progressStep;
            const sy = 76 + idx * 46;
            const dotColor = idx === 3 && active ? CIVITAS_THEME.colors.green : active ? CIVITAS_THEME.colors.blueBright : "#CBD5E1";
            return (
              <g key={label} transform={`translate(-66, ${sy})`}>
                {idx < 3 && (
                  <line
                    x1={0}
                    y1={12}
                    x2={0}
                    y2={42}
                    stroke={idx < progressStep ? CIVITAS_THEME.colors.blueBright : "#CBD5E1"}
                    strokeWidth={3}
                  />
                )}
                <circle cx={0} cy={0} r={11} fill={dotColor} />
                {active && (
                  <path d="M-4 0 L-1 3 L5 -3" fill="none" stroke="#FFFFFF" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
                )}
                <text
                  x={22}
                  y={5}
                  fontFamily={CIVITAS_THEME.fonts.sans}
                  fontSize={15}
                  fontWeight={active ? 700 : 500}
                  fill={active ? CIVITAS_THEME.colors.ink : "#94A3B8"}
                >
                  {label}
                </text>
              </g>
            );
          })}
        </g>
      )}
    </g>
  );
};
