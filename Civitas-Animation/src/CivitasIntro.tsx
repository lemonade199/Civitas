import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { Scene01Problem } from "../scenes/scene-01/Scene01Problem";
import { Scene02Challenges } from "../scenes/scene-02/Scene02Challenges";
import { Scene03IntroCivitas } from "../scenes/scene-03/Scene03IntroCivitas";
import { Scene04PurposeSolution } from "../scenes/scene-04/Scene04PurposeSolution";
import { Scene05Closing } from "../scenes/scene-05/Scene05Closing";
import { TIMING } from "./timing";

export const CivitasIntro: React.FC = () => {
  const tFrames = TIMING.transitionFrames;
  const s1 = TIMING.scenes["scene-01"];
  const s2 = TIMING.scenes["scene-02"];
  const s3 = TIMING.scenes["scene-03"];
  const s4 = TIMING.scenes["scene-04"];
  const s5 = TIMING.scenes["scene-05"];

  const tr = linearTiming({ durationInFrames: tFrames });

  return (
    <AbsoluteFill>
      {/* Continuous soft inspirational BGM */}
      <Audio src={staticFile("audio/bgm-inspirational.wav")} volume={0.38} />

      <TransitionSeries>
        {/* SCENE 1 */}
        <TransitionSeries.Sequence durationInFrames={s1.durationInFrames}>
          <Scene01Problem durationInFrames={s1.durationInFrames} />
          <Sequence from={s1.leadInFrames}>
            <Audio src={staticFile(s1.voFile)} volume={1} />
          </Sequence>
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition presentation={slide({ direction: "from-right" })} timing={tr} />

        {/* SCENE 2 */}
        <TransitionSeries.Sequence durationInFrames={s2.durationInFrames}>
          <Scene02Challenges durationInFrames={s2.durationInFrames} />
          <Sequence from={s2.leadInFrames}>
            <Audio src={staticFile(s2.voFile)} volume={1} />
          </Sequence>
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition presentation={fade()} timing={tr} />

        {/* SCENE 3 */}
        <TransitionSeries.Sequence durationInFrames={s3.durationInFrames}>
          <Scene03IntroCivitas durationInFrames={s3.durationInFrames} />
          <Sequence from={s3.leadInFrames}>
            <Audio src={staticFile(s3.voFile)} volume={1} />
          </Sequence>
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition presentation={slide({ direction: "from-right" })} timing={tr} />

        {/* SCENE 4 */}
        <TransitionSeries.Sequence durationInFrames={s4.durationInFrames}>
          <Scene04PurposeSolution durationInFrames={s4.durationInFrames} />
          <Sequence from={s4.leadInFrames}>
            <Audio src={staticFile(s4.voFile)} volume={1} />
          </Sequence>
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition presentation={fade()} timing={tr} />

        {/* SCENE 5 */}
        <TransitionSeries.Sequence durationInFrames={s5.durationInFrames}>
          <Scene05Closing durationInFrames={s5.durationInFrames} />
          <Sequence from={s5.leadInFrames}>
            <Audio src={staticFile(s5.voFile)} volume={1} />
          </Sequence>
        </TransitionSeries.Sequence>
      </TransitionSeries>
    </AbsoluteFill>
  );
};
