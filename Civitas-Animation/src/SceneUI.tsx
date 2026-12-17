import React from "react";
import { interpolate, spring, useVideoConfig } from "remotion";
import { CIVITAS_THEME } from "./theme";

interface ScenePillProps {
  frame: number;
  startFrame: number;
  label: string;
  accent?: string;
}

/**
 * Clean, unobtrusive top-left scene indicator pill.
 */
export const ScenePill: React.FC<ScenePillProps> = ({
  frame,
  startFrame,
  label,
  accent = CIVITAS_THEME.colors.navy,
}) => {
  const { fps } = useVideoConfig();
  const enter = spring({
    frame: Math.max(0, frame - startFrame),
    fps,
    config: { damping: 18, stiffness: 130 },
  });
  const translateY = interpolate(enter, [0, 1], [-24, 0]);
  const opacity = interpolate(enter, [0, 1], [0, 1]);

  return (
    <div
      style={{
        position: "absolute",
        top: 44,
        left: 64,
        transform: `translateY(${translateY}px)`,
        opacity,
        display: "inline-flex",
        alignItems: "center",
        gap: 12,
        backgroundColor: "rgba(255, 255, 255, 0.92)",
        border: `1.5px solid ${CIVITAS_THEME.colors.border}`,
        borderRadius: 999,
        padding: "10px 22px",
        boxShadow: "0 10px 28px rgba(15, 42, 74, 0.10)",
      }}
    >
      <span
        style={{
          width: 10,
          height: 10,
          borderRadius: 999,
          backgroundColor: accent,
          display: "inline-block",
        }}
      />
      <span
        style={{
          fontFamily: CIVITAS_THEME.fonts.display,
          fontSize: 20,
          fontWeight: 700,
          color: CIVITAS_THEME.colors.ink,
          letterSpacing: "0.02em",
        }}
      >
        {label}
      </span>
    </div>
  );
};

interface KineticCalloutProps {
  frame: number;
  startFrame: number;
  endFrame?: number;
  title: string;
  subtitle?: string;
  x: number;
  y: number;
  accent?: string;
}

/**
 * Animated floating callout card with smooth spring entrance & exit.
 */
export const KineticCallout: React.FC<KineticCalloutProps> = ({
  frame,
  startFrame,
  endFrame,
  title,
  subtitle,
  x,
  y,
  accent = CIVITAS_THEME.colors.navy,
}) => {
  const { fps } = useVideoConfig();
  const enter = spring({
    frame: Math.max(0, frame - startFrame),
    fps,
    config: { damping: 16, stiffness: 120 },
  });

  const exitOpacity =
    endFrame !== undefined
      ? interpolate(frame, [endFrame - 12, endFrame], [1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 1;

  const opacity = frame < startFrame ? 0 : Math.min(1, enter) * exitOpacity;
  const scale = interpolate(enter, [0, 1], [0.88, 1]);
  const translateY = interpolate(enter, [0, 1], [18, 0]);

  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        transform: `translate(-50%, -50%) translateY(${translateY}px) scale(${scale})`,
        opacity,
        backgroundColor: "rgba(255, 255, 255, 0.95)",
        borderLeft: `6px solid ${accent}`,
        borderRadius: 14,
        padding: "14px 22px",
        boxShadow: "0 14px 36px rgba(15, 42, 74, 0.14)",
        minWidth: 250,
        maxWidth: 360,
      }}
    >
      <div
        style={{
          fontFamily: CIVITAS_THEME.fonts.display,
          fontSize: 22,
          fontWeight: 700,
          color: CIVITAS_THEME.colors.ink,
          lineHeight: 1.25,
        }}
      >
        {title}
      </div>
      {subtitle && (
        <div
          style={{
            marginTop: 4,
            fontFamily: CIVITAS_THEME.fonts.sans,
            fontSize: 16,
            fontWeight: 500,
            color: CIVITAS_THEME.colors.muted,
            lineHeight: 1.35,
          }}
        >
          {subtitle}
        </div>
      )}
    </div>
  );
};
