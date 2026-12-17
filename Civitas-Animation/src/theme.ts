export const CIVITAS_THEME = {
  colors: {
    ink: "#010038",
    navyDark: "#0F2A4A",
    navy: "#293A80",
    blue: "#537EC5",
    blueBright: "#1D4ED8",
    amber: "#F39422",
    amberBright: "#FCA311",
    teal: "#0F766E",
    green: "#16A34A",
    red: "#DC2626",
    redDark: "#B91C1C",
    canvas: "#F6F8FC",
    surface: "#FFFFFF",
    border: "#DCE3F1",
    muted: "#4C5775",
    overcastSkyTop: "#CBD5E1",
    overcastSkyBottom: "#E2E8F0",
    brightSkyTop: "#BAE6FD",
    brightSkyBottom: "#FEF3C7",
  },
  fonts: {
    display: '"Plus Jakarta Sans", "Segoe UI", system-ui, -apple-system, sans-serif',
    sans: '"Public Sans", "Segoe UI", system-ui, -apple-system, sans-serif',
    mono: '"JetBrains Mono", Consolas, monospace',
  },
} as const;

export const VIDEO_CONFIG = {
  width: 1920,
  height: 1080,
  fps: 30,
} as const;
