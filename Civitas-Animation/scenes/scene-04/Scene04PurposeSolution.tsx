import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { CitizenCharacter } from "../../assets/characters/CitizenCharacter";
import { OfficerCharacter } from "../../assets/characters/OfficerCharacter";
import { AgencyCard, SmartphoneMockup } from "../../assets/illustrations/WorkflowVisuals";
import { ScenePill } from "../../src/SceneUI";
import { CIVITAS_THEME } from "../../src/theme";

/**
 * SCENE 4 — THE PURPOSE AND SOLUTION
 * Continuous left-to-right visual storytelling synchronized with narration:
 * 1) Mudah Diakses: Citizen submits report card easily on smartphone.
 * 2) Tepat Sasaran & Urgensi: Civitas core routes report to matching agency & identifies urgency level.
 * 3) Terorganisir: Officer manages organized incoming reports on dashboard.
 * 4) Transparan & Terpantau: Citizen tracks live progress (Terkirim -> Diarahkan -> Diproses -> Selesai).
 */
export const Scene04PurposeSolution: React.FC<{ durationInFrames: number }> = ({
  durationInFrames,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Four synchronized visual beats proportional to scene duration
  const f1 = Math.round(durationInFrames * 0.03);
  const f2 = Math.round(durationInFrames * 0.24);
  const f3 = Math.round(durationInFrames * 0.49);
  const f4 = Math.round(durationInFrames * 0.72);

  const beat1 = spring({ frame: Math.max(0, frame - f1), fps, config: { damping: 16, stiffness: 110 } });
  const beat2 = spring({ frame: Math.max(0, frame - f2), fps, config: { damping: 16, stiffness: 110 } });
  const beat3 = spring({ frame: Math.max(0, frame - f3), fps, config: { damping: 16, stiffness: 110 } });
  const beat4 = spring({ frame: Math.max(0, frame - f4), fps, config: { damping: 16, stiffness: 110 } });

  // Ticket flying from citizen phone -> Civitas hub -> Officer board
  const packet1Progress = interpolate(
    frame,
    [Math.round(durationInFrames * 0.11), Math.round(durationInFrames * 0.23)],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  const packet2Progress = interpolate(
    frame,
    [Math.round(durationInFrames * 0.35), Math.round(durationInFrames * 0.48)],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  // Live progress step on citizen's tracking view
  const progressStep =
    frame < Math.round(durationInFrames * 0.61)
      ? 1
      : frame < Math.round(durationInFrames * 0.76)
        ? 2
        : 3;
  const phoneMode = frame < Math.round(durationInFrames * 0.65) ? "submit" : "track";

  // Active highlight pill
  const activeStage = frame < f2 ? 0 : frame < f3 ? 1 : frame < f4 ? 2 : 3;
  const stageLabels = [
    { num: "01", title: "Mudah Diakses", color: CIVITAS_THEME.colors.blueBright },
    { num: "02", title: "Arahkan & Identifikasi Urgensi", color: CIVITAS_THEME.colors.amber },
    { num: "03", title: "Kelola Terorganisir", color: CIVITAS_THEME.colors.teal },
    { num: "04", title: "Pantau Perkembangan", color: CIVITAS_THEME.colors.green },
  ];

  return (
    <AbsoluteFill style={{ backgroundColor: CIVITAS_THEME.colors.canvas, overflow: "hidden" }}>
      <svg width={1920} height={1080} viewBox="0 0 1920 1080">
        {/* Top stage progress bar */}
        <g transform="translate(960, 130)">
          {stageLabels.map((st, idx) => {
            const sx = (idx - 1.5) * 420;
            const isActive = idx <= activeStage;
            return (
              <g key={st.num} transform={`translate(${sx}, 0)`}>
                <rect
                  x={-185}
                  y={-28}
                  width={370}
                  height={56}
                  rx={14}
                  fill={isActive ? "#FFFFFF" : "#E2E8F0"}
                  stroke={isActive ? st.color : "#CBD5E1"}
                  strokeWidth={isActive ? 2.5 : 1.5}
                />
                <circle cx={-150} cy={0} r={16} fill={isActive ? st.color : "#94A3B8"} />
                <text
                  x={-150}
                  y={6}
                  textAnchor="middle"
                  fontFamily={CIVITAS_THEME.fonts.mono}
                  fontSize={14}
                  fontWeight={800}
                  fill="#FFFFFF"
                >
                  {st.num}
                </text>
                <text
                  x={-122}
                  y={6}
                  fontFamily={CIVITAS_THEME.fonts.display}
                  fontSize={18}
                  fontWeight={700}
                  fill={isActive ? CIVITAS_THEME.colors.ink : "#64748B"}
                >
                  {st.title}
                </text>
              </g>
            );
          })}
        </g>

        {/* Flow connecting lines */}
        <path
          d="M 470 500 L 760 500"
          stroke={CIVITAS_THEME.colors.blue}
          strokeWidth={5}
          strokeDasharray="10 8"
          opacity={beat2 * 0.7}
        />
        <path
          d="M 1080 500 L 1320 500"
          stroke={CIVITAS_THEME.colors.teal}
          strokeWidth={5}
          strokeDasharray="10 8"
          opacity={beat3 * 0.7}
        />

        {/* STAGE 1 & 4: Citizen + Smartphone on Left */}
        <g opacity={beat1}>
          <CitizenCharacter
            frame={frame}
            pose={frame >= Math.round(durationInFrames * 0.76) ? "happy" : "holdingPhone"}
            expression={frame >= Math.round(durationInFrames * 0.76) ? "smiling" : "hopeful"}
            facing="right"
            scale={1.2}
            x={165}
            y={815}
          />
          <SmartphoneMockup
            x={360}
            y={540}
            scale={0.96}
            mode={phoneMode}
            progressStep={progressStep}
          />
        </g>

        {/* Flying Report Packet 1 (Phone -> Civitas) */}
        {packet1Progress > 0 && packet1Progress < 1 && (
          <g
            transform={`translate(${interpolate(packet1Progress, [0, 1], [460, 820])}, ${
              500 - Math.sin(packet1Progress * Math.PI) * 55
            })`}
          >
            <rect x={-48} y={-28} width={96} height={56} rx={10} fill="#FFFFFF" stroke="#1D4ED8" strokeWidth={3} />
            <rect x={-34} y={-12} width={68} height={8} rx={4} fill="#1D4ED8" />
            <rect x={-34} y={4} width={44} height={8} rx={4} fill="#94A3B8" />
          </g>
        )}

        {/* STAGE 2: Civitas Smart Triage & Urgency Classification Core (Center) */}
        <g
          transform={`translate(920, 500) scale(${interpolate(beat2, [0, 1], [0.85, 1])})`}
          opacity={beat2}
        >
          <rect
            x={-175}
            y={-225}
            width={350}
            height={450}
            rx={24}
            fill="#FFFFFF"
            stroke={CIVITAS_THEME.colors.border}
            strokeWidth={2.5}
          />
          <rect x={-175} y={-225} width={350} height={66} rx={24} fill={CIVITAS_THEME.colors.navy} />
          <rect x={-175} y={-185} width={350} height={26} fill={CIVITAS_THEME.colors.navy} />
          <text
            x={0}
            y={-184}
            textAnchor="middle"
            fontFamily={CIVITAS_THEME.fonts.display}
            fontSize={21}
            fontWeight={700}
            fill="#FFFFFF"
          >
            Klasifikasi & Arahkan
          </text>

          {/* Urgency Levels */}
          <text
            x={-140}
            y={-120}
            fontFamily={CIVITAS_THEME.fonts.sans}
            fontSize={16}
            fontWeight={700}
            fill={CIVITAS_THEME.colors.muted}
          >
            TINGKAT URGENSI
          </text>
          {[
            { label: "Tinggi — Darurat", color: "#DC2626", bg: "#FEE2E2", y: -82, active: true },
            { label: "Sedang — Perbaikan", color: "#D97706", bg: "#FEF3C7", y: -24, active: false },
            { label: "Rendah — Pemeliharaan", color: "#0F766E", bg: "#CCFBF1", y: 34, active: false },
          ].map((u) => (
            <g key={u.label} transform={`translate(0, ${u.y})`}>
              <rect
                x={-140}
                y={-22}
                width={280}
                height={44}
                rx={10}
                fill={u.active ? u.bg : "#F8FAFC"}
                stroke={u.active ? u.color : "#E2E8F0"}
                strokeWidth={u.active ? 2.5 : 1.5}
              />
              <circle cx={-114} cy={0} r={7} fill={u.color} />
              <text
                x={-96}
                y={6}
                fontFamily={CIVITAS_THEME.fonts.sans}
                fontSize={16}
                fontWeight={u.active ? 700 : 500}
                fill={CIVITAS_THEME.colors.ink}
              >
                {u.label}
              </text>
            </g>
          ))}

          {/* Auto-routed Agency */}
          <text
            x={-140}
            y={104}
            fontFamily={CIVITAS_THEME.fonts.sans}
            fontSize={16}
            fontWeight={700}
            fill={CIVITAS_THEME.colors.muted}
          >
            INSTANSI TUJUAN
          </text>
          <rect x={-140} y={120} width={280} height={68} rx={12} fill="#EFF6FF" stroke="#1D4ED8" strokeWidth={2} />
          <text
            x={0}
            y={150}
            textAnchor="middle"
            fontFamily={CIVITAS_THEME.fonts.display}
            fontSize={19}
            fontWeight={700}
            fill={CIVITAS_THEME.colors.navy}
          >
            Dinas Pekerjaan Umum
          </text>
          <text
            x={0}
            y={174}
            textAnchor="middle"
            fontFamily={CIVITAS_THEME.fonts.sans}
            fontSize={14}
            fontWeight={600}
            fill="#16A34A"
          >
            Terarah Otomatis & Terjadwal
          </text>
        </g>

        {/* Flying Packet 2 (Civitas -> Officer Dashboard) */}
        {packet2Progress > 0 && packet2Progress < 1 && (
          <g
            transform={`translate(${interpolate(packet2Progress, [0, 1], [1095, 1340])}, ${
              500 - Math.sin(packet2Progress * Math.PI) * 45
            })`}
          >
            <rect x={-44} y={-24} width={88} height={48} rx={10} fill="#0F766E" />
            <path d="M-12 0 L-3 9 L14 -8" fill="none" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" />
          </g>
        )}

        {/* STAGE 3: Officer & Organized Ticket Board (Right) */}
        <g
          transform={`translate(1540, 470) scale(${interpolate(beat3, [0, 1], [0.88, 1])})`}
          opacity={beat3}
        >
          <rect
            x={-215}
            y={-205}
            width={430}
            height={330}
            rx={22}
            fill="#FFFFFF"
            stroke={CIVITAS_THEME.colors.border}
            strokeWidth={2.5}
          />
          <rect x={-215} y={-205} width={430} height={60} rx={22} fill={CIVITAS_THEME.colors.teal} />
          <rect x={-215} y={-170} width={430} height={25} fill={CIVITAS_THEME.colors.teal} />
          <text
            x={0}
            y={-168}
            textAnchor="middle"
            fontFamily={CIVITAS_THEME.fonts.display}
            fontSize={20}
            fontWeight={700}
            fill="#FFFFFF"
          >
            Panel Petugas Terorganisir
          </text>

          <AgencyCard
            x={0}
            y={-75}
            title="Jalan Berlubang #0482"
            subtitle={frame >= Math.round(durationInFrames * 0.76) ? "Status: Selesai Ditangani" : "Status: Sedang Diproses"}
            accent={frame >= Math.round(durationInFrames * 0.76) ? "#16A34A" : "#F39422"}
            badgeText={frame >= Math.round(durationInFrames * 0.76) ? "✓" : "⚡"}
            badgeColor={frame >= Math.round(durationInFrames * 0.76) ? "#16A34A" : "#F39422"}
            scale={0.95}
          />
          <AgencyCard
            x={0}
            y={35}
            title="Lampu Jalan #0481"
            subtitle="Status: Terverifikasi"
            accent="#1D4ED8"
            badgeText="✓"
            badgeColor="#16A34A"
            scale={0.95}
          />
        </g>

        <g opacity={beat3}>
          <OfficerCharacter
            frame={frame}
            pose={frame >= Math.round(durationInFrames * 0.76) ? "wave" : "working"}
            facing="left"
            scale={1.18}
            x={1720}
            y={860}
          />
        </g>

        {/* STAGE 4: Transparency Banner at Bottom */}
        {beat4 > 0.05 && (
          <g transform="translate(1150, 880)" opacity={beat4}>
            <rect x={-460} y={-44} width={920} height={88} rx={20} fill="#FFFFFF" stroke="#16A34A" strokeWidth={2.5} />
            <circle cx={-405} cy={0} r={22} fill="#16A34A" />
            <path d="M-415 0 L-408 7 L-394 -7" fill="none" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" />
            <text
              x={-365}
              y={-5}
              fontFamily={CIVITAS_THEME.fonts.display}
              fontSize={22}
              fontWeight={700}
              fill={CIVITAS_THEME.colors.ink}
            >
              Transparan, Efektif & Meningkatkan Pelayanan Publik
            </text>
            <text
              x={-365}
              y={23}
              fontFamily={CIVITAS_THEME.fonts.sans}
              fontSize={16}
              fontWeight={500}
              fill={CIVITAS_THEME.colors.muted}
            >
              Warga dapat memantau setiap tahapan penanganan laporan secara jelas
            </text>
          </g>
        )}
      </svg>

      {/* Small Civitas Logo Watermark inside Hub */}
      <div
        style={{
          position: "absolute",
          left: 920,
          top: 230,
          transform: `translate(-50%, -50%) scale(${beat2})`,
          opacity: beat2,
          width: 64,
          height: 64,
          borderRadius: "50%",
          backgroundColor: "#FFFFFF",
          border: `2px solid ${CIVITAS_THEME.colors.border}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: "0 8px 20px rgba(15, 42, 74, 0.14)",
        }}
      >
        <Img src={staticFile("logo-civitas.png")} style={{ width: 48, height: 48, objectFit: "contain" }} />
      </div>

      <ScenePill frame={frame} startFrame={10} label="Tujuan & Solusi Civitas" accent={CIVITAS_THEME.colors.teal} />
    </AbsoluteFill>
  );
};
