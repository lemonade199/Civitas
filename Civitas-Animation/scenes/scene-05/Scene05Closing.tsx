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
import { NeighborhoodBg } from "../../assets/backgrounds/NeighborhoodBg";
import { CitizenCharacter } from "../../assets/characters/CitizenCharacter";
import { OfficerCharacter } from "../../assets/characters/OfficerCharacter";
import { SupportingCitizen } from "../../assets/characters/SupportingCitizens";
import {
  PotholeProp,
  PublicFacilityProp,
  StreetlightProp,
} from "../../assets/illustrations/InfrastructureProps";
import { CIVITAS_THEME } from "../../src/theme";

/**
 * SCENE 5 — CLOSING
 * 1) Same neighborhood as Scene 1, now bright, clean, repaired, and organized.
 * 2) Raka walks happily alongside neighbors and waves at a friendly officer.
 * 3) Camera rises into the bright sky for the final Civitas logo + tagline:
 *    "Civitas — Suarakan Kepedulian, Wujudkan Perubahan!"
 */
export const Scene05Closing: React.FC<{ durationInFrames: number }> = ({
  durationInFrames,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const walkDuration = Math.round(durationInFrames * 0.45);
  const finaleStart = Math.round(durationInFrames * 0.48);

  const panX = interpolate(frame, [0, walkDuration], [0, 320], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const rakaX = interpolate(frame, [0, walkDuration], [340, 740], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const finaleSpring = spring({
    frame: Math.max(0, frame - finaleStart),
    fps,
    config: { damping: 14, stiffness: 95 },
  });

  // Gentle vertical lift of camera/card overlay for grand finale
  const overlayBgOpacity = interpolate(
    frame,
    [finaleStart, finaleStart + 35],
    [0, 0.88],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  const taglineSpring = spring({
    frame: Math.max(0, frame - (finaleStart + 28)),
    fps,
    config: { damping: 15, stiffness: 105 },
  });

  return (
    <AbsoluteFill style={{ backgroundColor: CIVITAS_THEME.colors.brightSkyTop, overflow: "hidden" }}>
      <svg width={1920} height={1080} viewBox="0 0 1920 1080">
        <NeighborhoodBg frame={frame} mood="bright" panX={panX} />

        {/* Repaired, clean infrastructure */}
        <g transform={`translate(${-panX}, 0)`}>
          <PotholeProp frame={frame} x={680} y={915} broken={false} />
          <StreetlightProp frame={frame} x={1150} y={795} broken={false} />
          <PublicFacilityProp frame={frame} x={1650} y={788} broken={false} />
        </g>

        {/* Happy community & officer */}
        <SupportingCitizen frame={frame} variant="woman" facing="right" scale={1.1} x={520} y={788} />
        <SupportingCitizen frame={frame} variant="elder" facing="left" scale={1.08} x={1140} y={790} />
        <OfficerCharacter frame={frame} pose="wave" facing="left" scale={1.26} x={1360} y={794} />

        <CitizenCharacter
          frame={frame}
          pose={frame < walkDuration ? "walk" : "wave"}
          expression="smiling"
          facing="right"
          scale={1.32}
          x={rakaX}
          y={792}
        />
      </svg>

      {/* Soft bright translucent veil for finale logo lockup */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(circle at 50% 45%, rgba(255,255,255,0.96) 0%, rgba(239,246,255,0.92) 60%, rgba(219,234,254,0.88) 100%)",
          opacity: overlayBgOpacity,
          pointerEvents: "none",
        }}
      />

      {/* Grand Finale Brand Lockup */}
      {frame >= finaleStart && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "0 120px",
            textAlign: "center",
          }}
        >
          <div
            style={{
              transform: `scale(${finaleSpring})`,
              width: 240,
              height: 240,
              borderRadius: "50%",
              backgroundColor: "#FFFFFF",
              boxShadow: "0 24px 70px rgba(41, 58, 128, 0.20)",
              border: `3px solid ${CIVITAS_THEME.colors.border}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Img
              src={staticFile("logo-civitas.png")}
              style={{ width: 192, height: 192, objectFit: "contain" }}
            />
          </div>

          <div
            style={{
              marginTop: 32,
              opacity: finaleSpring,
              transform: `translateY(${interpolate(finaleSpring, [0, 1], [24, 0])}px)`,
              fontFamily: CIVITAS_THEME.fonts.display,
              fontSize: 72,
              fontWeight: 800,
              color: CIVITAS_THEME.colors.ink,
              letterSpacing: "0.09em",
            }}
          >
            CIVITAS
          </div>

          <div
            style={{
              marginTop: 18,
              opacity: taglineSpring,
              transform: `translateY(${interpolate(taglineSpring, [0, 1], [20, 0])}px)`,
              fontFamily: CIVITAS_THEME.fonts.display,
              fontSize: 36,
              fontWeight: 700,
              color: CIVITAS_THEME.colors.navy,
              backgroundColor: "#FEF3C7",
              border: `2px solid ${CIVITAS_THEME.colors.amber}`,
              borderRadius: 999,
              padding: "14px 42px",
              boxShadow: "0 12px 32px rgba(243, 148, 34, 0.18)",
            }}
          >
            Suara Masyarakat, Langkah Menuju Perubahan
          </div>
          <div
            style={{
              marginTop: 14,
              opacity: taglineSpring,
              fontFamily: CIVITAS_THEME.fonts.sans,
              fontSize: 24,
              fontWeight: 600,
              color: CIVITAS_THEME.colors.muted,
            }}
          >
            Suarakan Kepedulian, Wujudkan Perubahan!
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};
