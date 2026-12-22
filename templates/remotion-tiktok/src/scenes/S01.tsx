import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Character } from "../components/Character";
import { PALETTE, SAFE } from "../data/config";
import type { SceneProps } from "../data/storyboard";

/**
 * Contoh scene. Salin untuk S02, S03, ...
 * - useCurrentFrame() di sini LOKAL (mulai 0 di awal Sequence).
 * - Frame global (untuk lip-sync/audio) = frame lokal + startFrame.
 * Satu scene = satu gagasan. Layer: background, midground, karakter, foreground.
 */
export const S01: React.FC<SceneProps> = ({ startFrame }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const globalFrame = frame + startFrame;

  // Kamera: push-in pelan, fungsi murni dari frame.
  const zoom = interpolate(frame, [0, durationInFrames], [1, 1.08], {
    easing: Easing.bezier(0.2, 0.6, 0.2, 1),
    extrapolateRight: "clamp",
  });

  // Karakter masuk dengan overshoot ringan.
  const enter = interpolate(frame, [0, 14], [120, 0], {
    easing: Easing.out(Easing.back(1.4)),
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ background: PALETTE.bg }}>
      <AbsoluteFill style={{ transform: `scale(${zoom})` }}>
        {/* Background */}
        <AbsoluteFill
          style={{
            background: `radial-gradient(circle at 50% 35%, ${PALETTE.bgSoft}, ${PALETTE.bg} 70%)`,
          }}
        />
        {/* Karakter: kaki/alasnya di area aman, tidak tertutup caption */}
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: SAFE.top + 120,
            display: "flex",
            justifyContent: "center",
            transform: `translateY(${enter}px)`,
          }}
        >
          <Character globalFrame={globalFrame} scale={1.4} />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
