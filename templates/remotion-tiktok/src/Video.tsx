import React, { useMemo } from "react";
import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import { AUDIO_FILE, AUDIO_VOLUME, PALETTE } from "./data/config";
import { buildSlots } from "./data/storyboard";
import { Subtitles } from "./components/Subtitles";

/**
 * Audio dan Subtitles berada DI LUAR <Sequence> scene, jadi memakai frame global.
 * Slot scene berurutan tanpa celah dan menutup seluruh durasi (lihat storyboard.ts).
 */
export const Video: React.FC = () => {
  const slots = useMemo(() => buildSlots(), []);

  return (
    <AbsoluteFill style={{ backgroundColor: PALETTE.bg }}>
      {AUDIO_FILE ? <Audio src={staticFile(AUDIO_FILE)} volume={AUDIO_VOLUME} /> : null}
      {slots.map(({ id, from, durationInFrames, Component }) => (
        <Sequence key={id} from={from} durationInFrames={durationInFrames} name={id}>
          <Component startFrame={from} />
        </Sequence>
      ))}
      <Subtitles />
    </AbsoluteFill>
  );
};
