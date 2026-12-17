import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { NeighborhoodBg } from "../../assets/backgrounds/NeighborhoodBg";
import { CitizenCharacter } from "../../assets/characters/CitizenCharacter";
import {
  PotholeProp,
  PublicFacilityProp,
  StreetlightProp,
} from "../../assets/illustrations/InfrastructureProps";
import { KineticCallout, ScenePill } from "../../src/SceneUI";
import { CIVITAS_THEME } from "../../src/theme";

/**
 * SCENE 1 — THE PROBLEM
 * Raka walks through an overcast neighborhood and discovers:
 * 1) A pothole on the road
 * 2) A broken flickering streetlight
 * 3) Damaged public facilities (park bench & bin)
 * He stops, looks concerned & confused about where to report them.
 */
export const Scene01Problem: React.FC<{ durationInFrames: number }> = ({
  durationInFrames,
}) => {
  const frame = useCurrentFrame();

  // Smooth camera pan across the neighborhood during the first ~60% of the scene
  const panEnd = Math.round(durationInFrames * 0.56);
  const stopWalkFrame = Math.round(durationInFrames * 0.58);

  const panX = interpolate(frame, [0, panEnd], [0, 520], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Slight zoom-in as Raka stops and wonders where to report
  const zoom = interpolate(
    frame,
    [stopWalkFrame, durationInFrames - 20],
    [1, 1.08],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  const rakaScreenX = interpolate(
    frame,
    [0, stopWalkFrame],
    [260, 740],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  const isWalking = frame < stopWalkFrame;
  const isHoldingPhone = frame >= stopWalkFrame && frame < stopWalkFrame + 120;
  const pose = isWalking ? "walk" : isHoldingPhone ? "holdingPhone" : "confused";
  const expression = frame < 110 ? "neutral" : frame < stopWalkFrame ? "concerned" : "confused";

  // Floating "?" bubbles around Raka when confused
  const showQuestions = frame >= stopWalkFrame + 20;
  const qOpacity = interpolate(
    frame,
    [stopWalkFrame + 20, stopWalkFrame + 45],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  return (
    <AbsoluteFill style={{ backgroundColor: CIVITAS_THEME.colors.overcastSkyBottom, overflow: "hidden" }}>
      <svg
        width={1920}
        height={1080}
        viewBox="0 0 1920 1080"
        style={{
          transform: `scale(${zoom})`,
          transformOrigin: "45% 65%",
        }}
      >
        <NeighborhoodBg frame={frame} mood="overcast" panX={panX} />

        {/* World-anchored damaged infrastructure */}
        <g transform={`translate(${-panX}, 0)`}>
          <PotholeProp frame={frame} x={680} y={915} broken />
          <StreetlightProp frame={frame} x={1150} y={795} broken />
          <PublicFacilityProp frame={frame} x={1650} y={788} broken />

          {/* Disconnected dashed lines appearing near the end to show lack of reporting channel */}
          {showQuestions && (
            <g opacity={qOpacity * 0.72}>
              <path
                d={`M${740 + panX} 540 Q${940 + panX} 410 ${1120 + panX} 450`}
                fill="none"
                stroke="#DC2626"
                strokeWidth={4}
                strokeDasharray="12 10"
              />
              <path
                d={`M${740 + panX} 550 Q${930 + panX} 590 ${1140 + panX} 610`}
                fill="none"
                stroke="#64748B"
                strokeWidth={4}
                strokeDasharray="10 10"
              />
            </g>
          )}
        </g>

        {/* Protagonist Raka walking on sidewalk */}
        <CitizenCharacter
          frame={frame}
          pose={pose}
          expression={expression}
          facing="right"
          scale={1.32}
          x={rakaScreenX}
          y={792}
        />

        {/* Floating Question Marks when Raka is confused */}
        {showQuestions && (
          <g opacity={qOpacity}>
            {[
              { dx: -68, dy: -278, size: 34, speed: 0.09, delay: 0 },
              { dx: 74, dy: -294, size: 42, speed: 0.11, delay: 1.2 },
              { dx: 12, dy: -338, size: 30, speed: 0.08, delay: 2.3 },
            ].map((q, idx) => {
              const floatY = Math.sin(frame * q.speed + q.delay) * 8;
              return (
                <g
                  key={idx}
                  transform={`translate(${rakaScreenX + q.dx}, ${792 + q.dy + floatY})`}
                >
                  <circle cx={0} cy={0} r={q.size * 0.65} fill="#FFFFFF" stroke="#F39422" strokeWidth={3} />
                  <text
                    x={0}
                    y={q.size * 0.28}
                    textAnchor="middle"
                    fontFamily={CIVITAS_THEME.fonts.display}
                    fontSize={q.size}
                    fontWeight={800}
                    fill="#F39422"
                  >
                    ?
                  </text>
                </g>
              );
            })}
          </g>
        )}
      </svg>

      {/* Scene label & visual callouts */}
      <ScenePill frame={frame} startFrame={12} label="Permasalahan di Sekitar Kita" accent="#DC2626" />

      <KineticCallout
        frame={frame}
        startFrame={42}
        endFrame={230}
        x={440}
        y={250}
        title="Jalan Berlubang"
        subtitle="Membahayakan pengguna jalan"
        accent="#DC2626"
      />

      <KineticCallout
        frame={frame}
        startFrame={205}
        endFrame={420}
        x={960}
        y={230}
        title="Lampu Jalan Rusak"
        subtitle="Penerangan lingkungan terganggu"
        accent="#F39422"
      />

      <KineticCallout
        frame={frame}
        startFrame={390}
        endFrame={620}
        x={1450}
        y={250}
        title="Fasilitas Umum Rusak"
        subtitle="Kurang terawat & sulit dilaporkan"
        accent="#475569"
      />

      <KineticCallout
        frame={frame}
        startFrame={stopWalkFrame + 35}
        endFrame={durationInFrames - 18}
        x={1320}
        y={490}
        title="Lapor ke Mana?"
        subtitle="Saluran pengaduan yang tepat belum diketahui"
        accent={CIVITAS_THEME.colors.navy}
      />
    </AbsoluteFill>
  );
};
