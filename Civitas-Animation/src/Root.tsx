import React from "react";
import { Composition } from "remotion";
import { CivitasIntro } from "./CivitasIntro";
import { VIDEO_CONFIG } from "./theme";
import { TIMING } from "./timing";

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="CivitasIntro"
      component={CivitasIntro}
      durationInFrames={TIMING.totalFrames}
      fps={VIDEO_CONFIG.fps}
      width={VIDEO_CONFIG.width}
      height={VIDEO_CONFIG.height}
    />
  );
};
