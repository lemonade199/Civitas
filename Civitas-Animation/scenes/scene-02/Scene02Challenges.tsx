import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { CitizenCharacter } from "../../assets/characters/CitizenCharacter";
import { AgencyCard } from "../../assets/illustrations/WorkflowVisuals";
import { KineticCallout, ScenePill } from "../../src/SceneUI";
import { CIVITAS_THEME } from "../../src/theme";

/**
 * SCENE 2 — THE EXISTING CHALLENGES
 * Visualizes:
 * - Difficulty identifying the responsible agency (tangled lines to 4 agencies)
 * - Lack of progress information (fogged/unknown progress bar)
 * - Limited transparency (opaque barrier)
 * - Ends with a glowing bridge spark forming for Scene 3.
 */
export const Scene02Challenges: React.FC<{ durationInFrames: number }> = ({
  durationInFrames,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const agencies = [
    { title: "Dinas Pekerjaan Umum", subtitle: "Jalan & Drainase", y: 270, accent: "#293A80" },
    { title: "Penerangan Jalan", subtitle: "Lampu & Kelistrikan", y: 410, accent: "#F39422" },
    { title: "Kebersihan & Taman", subtitle: "Fasilitas Taman & Sampah", y: 550, accent: "#0F766E" },
    { title: "Layanan Pengaduan", subtitle: "Saluran Umum", y: 690, accent: "#537EC5" },
  ];

  // Progress bar stuck & fogged
  const trackerAppear = spring({
    frame: Math.max(0, frame - 220),
    fps,
    config: { damping: 16, stiffness: 110 },
  });

  // Transparency barrier
  const barrierAppear = spring({
    frame: Math.max(0, frame - 370),
    fps,
    config: { damping: 16, stiffness: 110 },
  });

  // Bridge spark at the end of Scene 2 leading to Scene 3
  const bridgeStart = Math.max(460, durationInFrames - 160);
  const bridgeProgress = interpolate(frame, [bridgeStart, durationInFrames - 20], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ backgroundColor: "#E2E8F0", overflow: "hidden" }}>
      <svg width={1920} height={1080} viewBox="0 0 1920 1080">
        {/* Subtle technical grid */}
        <defs>
          <pattern id="grid-s2" width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M 48 0 L 0 0 0 48" fill="none" stroke="#CBD5E1" strokeWidth="1.2" />
          </pattern>
        </defs>
        <rect width={1920} height={1080} fill="#EEF2F6" />
        <rect width={1920} height={1080} fill="url(#grid-s2)" opacity={0.6} />

        {/* Tangled confusing arrows from Citizen (left) to Agencies (center-right) */}
        {agencies.map((ag, idx) => {
          const pathEnter = interpolate(frame, [20 + idx * 18, 65 + idx * 18], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          const dashOffset = (frame * 2.2 + idx * 30) % 40;
          return (
            <g key={ag.title} opacity={pathEnter}>
              <path
                d={`M 360 560 C 520 ${560 + (idx - 1.5) * 140}, 560 ${ag.y + 80}, 760 ${ag.y}`}
                fill="none"
                stroke="#94A3B8"
                strokeWidth={4}
                strokeDasharray="10 8"
                strokeDashoffset={-dashOffset}
              />
            </g>
          );
        })}

        {/* Raka on the left looking confused */}
        <CitizenCharacter
          frame={frame}
          pose="confused"
          expression="confused"
          facing="right"
          scale={1.45}
          x={250}
          y={760}
        />

        {/* Four Agency Cards with pulsing "?" */}
        {agencies.map((ag, idx) => {
          const cardSpr = spring({
            frame: Math.max(0, frame - (18 + idx * 14)),
            fps,
            config: { damping: 15, stiffness: 120 },
          });
          return (
            <AgencyCard
              key={ag.title}
              x={920}
              y={ag.y}
              title={ag.title}
              subtitle={ag.subtitle}
              accent={ag.accent}
              badgeText="?"
              badgeColor="#F39422"
              opacity={cardSpr}
              scale={interpolate(cardSpr, [0, 1], [0.9, 1])}
            />
          );
        })}

        {/* Right Side Panel 1: Lack of Progress Information */}
        <g
          transform={`translate(1480, 355) scale(${interpolate(trackerAppear, [0, 1], [0.9, 1])})`}
          opacity={trackerAppear}
        >
          <rect x={-230} y={-110} width={460} height={220} rx={20} fill="#FFFFFF" stroke="#CBD5E1" strokeWidth={2} />
          <text
            x={-195}
            y={-65}
            fontFamily={CIVITAS_THEME.fonts.display}
            fontSize={24}
            fontWeight={700}
            fill={CIVITAS_THEME.colors.ink}
          >
            Perkembangan Laporan
          </text>
          <rect x={-195} y={-35} width={390} height={20} rx={10} fill="#E2E8F0" />
          <rect x={-195} y={-35} width={86} height={20} rx={10} fill="#94A3B8" />
          <text
            x={-195}
            y={22}
            fontFamily={CIVITAS_THEME.fonts.mono}
            fontSize={20}
            fontWeight={700}
            fill="#DC2626"
          >
            Status: Tidak Diketahui
          </text>
          <text
            x={-195}
            y={58}
            fontFamily={CIVITAS_THEME.fonts.sans}
            fontSize={17}
            fill={CIVITAS_THEME.colors.muted}
          >
            Tidak ada pembaruan & estimasi waktu
          </text>
        </g>

        {/* Right Side Panel 2: Limited Transparency Barrier */}
        <g
          transform={`translate(1480, 645) scale(${interpolate(barrierAppear, [0, 1], [0.9, 1])})`}
          opacity={barrierAppear}
        >
          <rect x={-230} y={-110} width={460} height={220} rx={20} fill="#1E293B" />
          <rect x={-195} y={-55} width={390} height={110} rx={12} fill="#334155" stroke="#64748B" strokeDasharray="8 6" strokeWidth={2} />
          {/* Lock Icon */}
          <rect x={-20} y={-10} width={40} height={32} rx={6} fill="#F39422" />
          <path d="M-12 -10 V-22 A12 12 0 0 1 12 -22 V-10" fill="none" stroke="#F39422" strokeWidth={5} />
          <text
            x={0}
            y={52}
            textAnchor="middle"
            fontFamily={CIVITAS_THEME.fonts.display}
            fontSize={22}
            fontWeight={700}
            fill="#F8FAFC"
          >
            Proses Penanganan Tertutup
          </text>
          <text
            x={0}
            y={82}
            textAnchor="middle"
            fontFamily={CIVITAS_THEME.fonts.sans}
            fontSize={16}
            fill="#CBD5E1"
          >
            Minim transparansi bagi masyarakat
          </text>
        </g>

        {/* Glowing bridge spark forming at end of Scene 2 */}
        {bridgeProgress > 0 && (
          <g opacity={bridgeProgress}>
            <line
              x1={320}
              y1={860}
              x2={320 + 1280 * bridgeProgress}
              y2={860}
              stroke="#1D4ED8"
              strokeWidth={6}
              strokeLinecap="round"
            />
            <circle
              cx={320 + 1280 * bridgeProgress}
              cy={860}
              r={14}
              fill="#FCA311"
            />
          </g>
        )}
      </svg>

      <ScenePill frame={frame} startFrame={10} label="Kendala Pengaduan Saat Ini" accent="#F39422" />

      <KineticCallout
        frame={frame}
        startFrame={45}
        endFrame={240}
        x={560}
        y={165}
        title="Sulit Menentukan Instansi"
        subtitle="Warga bingung mencari pihak berwenang"
        accent="#293A80"
      />

      {bridgeProgress > 0.25 && (
        <KineticCallout
          frame={frame}
          startFrame={bridgeStart + 25}
          x={960}
          y={945}
          title="Butuh Sarana Penghubung yang Terstruktur"
          accent={CIVITAS_THEME.colors.blueBright}
        />
      )}
    </AbsoluteFill>
  );
};
