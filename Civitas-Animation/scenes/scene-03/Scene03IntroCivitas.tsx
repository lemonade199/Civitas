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
import { SupportingCitizen } from "../../assets/characters/SupportingCitizens";
import { AgencyCard } from "../../assets/illustrations/WorkflowVisuals";
import { CIVITAS_THEME } from "../../src/theme";

/**
 * SCENE 3 — INTRODUCING CIVITAS
 * 1) Memorable spring reveal of the official Civitas logo with rotating orbital rings & digital pixel squares.
 * 2) Clean typography reveal: "CIVITAS" + "Platform Pengaduan Masyarakat Digital".
 * 3) Smooth transition into a connected ecosystem linking citizens & agencies via glowing data pulses.
 */
export const Scene03IntroCivitas: React.FC<{ durationInFrames: number }> = ({
  durationInFrames,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const logoSpring = spring({
    frame: Math.max(0, frame - 10),
    fps,
    config: { damping: 12, stiffness: 110 },
  });

  const titleSpring = spring({
    frame: Math.max(0, frame - 35),
    fps,
    config: { damping: 16, stiffness: 120 },
  });

  // At ~frame 170, logo shifts slightly up/center-compact as the ecosystem nodes connect around it
  const ecoStart = 175;
  const ecoProgress = spring({
    frame: Math.max(0, frame - ecoStart),
    fps,
    config: { damping: 16, stiffness: 90 },
  });

  const hubScale = interpolate(ecoProgress, [0, 1], [1.15, 0.78]);
  const hubY = interpolate(ecoProgress, [0, 1], [410, 340]);
  const titleY = interpolate(ecoProgress, [0, 1], [650, 560]);

  const pulseT = (frame % 48) / 48;

  return (
    <AbsoluteFill
      style={{
        background: "radial-gradient(circle at 50% 42%, #FFFFFF 0%, #EFF6FF 55%, #DBEAFE 100%)",
        overflow: "hidden",
      }}
    >
      <svg width={1920} height={1080} viewBox="0 0 1920 1080">
        {/* Expanding radial rings behind logo */}
        {[1, 2, 3].map((ring) => {
          const r = 150 + ring * 95 + Math.sin(frame * 0.04 + ring) * 8;
          return (
            <circle
              key={ring}
              cx={960}
              cy={hubY}
              r={r * logoSpring}
              fill="none"
              stroke={ring === 2 ? CIVITAS_THEME.colors.amber : CIVITAS_THEME.colors.blue}
              strokeWidth={ring === 2 ? 2.5 : 1.5}
              strokeDasharray={ring === 2 ? "14 10" : "none"}
              opacity={0.22}
              transform={`rotate(${frame * (ring % 2 === 0 ? 0.4 : -0.25)}, 960, ${hubY})`}
            />
          );
        })}

        {/* Floating brand pixel squares */}
        {[
          { x: 740, y: 210, s: 26, c: "#1D4ED8", sp: 0.06 },
          { x: 1180, y: 230, s: 20, c: "#F39422", sp: 0.08 },
          { x: 700, y: 520, s: 18, c: "#537EC5", sp: 0.07 },
          { x: 1210, y: 500, s: 24, c: "#293A80", sp: 0.05 },
        ].map((sq, i) => (
          <rect
            key={i}
            x={sq.x}
            y={sq.y + Math.sin(frame * sq.sp + i) * 12}
            width={sq.s}
            height={sq.s}
            rx={5}
            fill={sq.c}
            opacity={0.75 * logoSpring}
          />
        ))}

        {/* Ecosystem connections (Citizens on left <-> Civitas Hub <-> Agencies on right) */}
        {ecoProgress > 0.05 && (
          <g opacity={ecoProgress}>
            {/* Left paths from citizens to Civitas */}
            {[420, 560, 700].map((cy, idx) => (
              <g key={`l-${idx}`}>
                <path
                  d={`M 360 ${cy} C 560 ${cy}, 660 ${hubY}, 840 ${hubY}`}
                  fill="none"
                  stroke={CIVITAS_THEME.colors.blue}
                  strokeWidth={4}
                  opacity={0.65}
                />
                <circle
                  cx={interpolate(pulseT, [0, 1], [360, 840])}
                  cy={interpolate(pulseT, [0, 1], [cy, hubY])}
                  r={7}
                  fill={CIVITAS_THEME.colors.amber}
                />
              </g>
            ))}

            {/* Right paths from Civitas to Agencies */}
            {[320, 500, 680].map((ay, idx) => (
              <g key={`r-${idx}`}>
                <path
                  d={`M 1080 ${hubY} C 1240 ${hubY}, 1300 ${ay}, 1440 ${ay}`}
                  fill="none"
                  stroke={CIVITAS_THEME.colors.teal}
                  strokeWidth={4}
                  opacity={0.75}
                />
                <circle
                  cx={interpolate(pulseT, [0, 1], [1080, 1440])}
                  cy={interpolate(pulseT, [0, 1], [hubY, ay])}
                  r={7}
                  fill={CIVITAS_THEME.colors.blueBright}
                />
              </g>
            ))}

            {/* Citizens on Left */}
            <CitizenCharacter
              frame={frame}
              pose="holdingPhone"
              expression="hopeful"
              facing="right"
              scale={1.15}
              x={270}
              y={590}
            />
            <SupportingCitizen frame={frame} variant="woman" facing="right" scale={0.95} x={170} y={760} />
            <SupportingCitizen frame={frame} variant="elder" facing="right" scale={0.95} x={335} y={785} />

            {/* Agencies & Officer on Right */}
            <AgencyCard
              x={1590}
              y={320}
              title="Dinas Pekerjaan Umum"
              subtitle="Infrastruktur & Jalan"
              accent="#293A80"
              badgeText="✓"
              badgeColor="#16A34A"
            />
            <AgencyCard
              x={1590}
              y={500}
              title="Penerangan & Utilitas"
              subtitle="Layanan Teknis"
              accent="#F39422"
              badgeText="✓"
              badgeColor="#16A34A"
            />
            <AgencyCard
              x={1590}
              y={680}
              title="Kebersihan & Taman"
              subtitle="Fasilitas Publik"
              accent="#0F766E"
              badgeText="✓"
              badgeColor="#16A34A"
            />
            <OfficerCharacter frame={frame} pose="working" facing="left" scale={1.08} x={1745} y={890} />
          </g>
        )}
      </svg>

      {/* Official Civitas Logo */}
      <div
        style={{
          position: "absolute",
          left: 960,
          top: hubY,
          transform: `translate(-50%, -50%) scale(${logoSpring * hubScale})`,
          width: 260,
          height: 260,
          borderRadius: "50%",
          backgroundColor: "#FFFFFF",
          boxShadow: "0 20px 60px rgba(41, 58, 128, 0.18)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          border: `3px solid ${CIVITAS_THEME.colors.border}`,
        }}
      >
        <Img
          src={staticFile("logo-civitas.png")}
          style={{ width: 210, height: 210, objectFit: "contain" }}
        />
      </div>

      {/* Title & Subtitle */}
      <div
        style={{
          position: "absolute",
          left: 960,
          top: titleY,
          transform: `translate(-50%, 0) scale(${interpolate(titleSpring, [0, 1], [0.92, 1])})`,
          opacity: titleSpring,
          textAlign: "center",
          width: 900,
        }}
      >
        <div
          style={{
            fontFamily: CIVITAS_THEME.fonts.display,
            fontSize: 64,
            fontWeight: 800,
            color: CIVITAS_THEME.colors.ink,
            letterSpacing: "0.08em",
            lineHeight: 1.05,
          }}
        >
          CIVITAS
        </div>
        <div
          style={{
            marginTop: 12,
            fontFamily: CIVITAS_THEME.fonts.sans,
            fontSize: 28,
            fontWeight: 600,
            color: CIVITAS_THEME.colors.navy,
          }}
        >
          Platform Pengaduan Masyarakat Digital
        </div>
        {ecoProgress > 0.2 && (
          <div
            style={{
              marginTop: 16,
              display: "inline-block",
              backgroundColor: CIVITAS_THEME.colors.navy,
              color: "#FFFFFF",
              fontFamily: CIVITAS_THEME.fonts.sans,
              fontSize: 20,
              fontWeight: 600,
              padding: "10px 26px",
              borderRadius: 999,
              opacity: ecoProgress,
            }}
          >
            Menghubungkan Warga & Instansi Berwenang
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
