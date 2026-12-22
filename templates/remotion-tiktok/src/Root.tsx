import React from "react";
import { Composition } from "remotion";
import { Video } from "./Video";
import { COMPOSITION_ID, DURATION_IN_FRAMES, FPS, HEIGHT, WIDTH } from "./data/config";
import { loadProjectFonts } from "./lib/fonts";

loadProjectFonts();

export const RemotionRoot: React.FC = () => (
  <Composition
    id={COMPOSITION_ID}
    component={Video}
    durationInFrames={DURATION_IN_FRAMES}
    fps={FPS}
    width={WIDTH}
    height={HEIGHT}
  />
);
