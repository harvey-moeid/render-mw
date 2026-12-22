import React, { useMemo } from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { fitText } from "@remotion/layout-utils";
import { CAPTION_FONT_FAMILY, CAPTION_FONT_WEIGHT, PALETTE, SAFE } from "../data/config";
import { WORDS } from "../data/transcript";
import { groupWords } from "../lib/captions";

const MAX_FONT_SIZE = 84; // px, batas atas
const BOX_WIDTH = 900; // px, teks harus muat di lebar ini
const FADE_FRAMES = 4;

/**
 * Caption. Dipasang SEKALI di Video.tsx, di luar <Sequence> scene, sehingga
 * useCurrentFrame() di sini sudah frame global.
 * Satu grup terlihat pada satu waktu; di luar jendelanya render null.
 * Fade dikenakan pada grup, bukan pada kata (hindari opasitas berlipat).
 */
export const Subtitles: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const groups = useMemo(() => groupWords(WORDS, 4), []);

  const t = frame / fps;
  const group = groups.find((g) => t >= g.start && t < g.end);
  if (!group) return null;

  const startFrame = Math.round(group.start * fps);
  const endFrame = Math.round(group.end * fps);
  const opacity = interpolate(
    frame,
    [startFrame, startFrame + FADE_FRAMES, endFrame - FADE_FRAMES, endFrame],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  const fontSize = Math.min(
    MAX_FONT_SIZE,
    fitText({
      text: group.text,
      withinWidth: BOX_WIDTH,
      fontFamily: CAPTION_FONT_FAMILY,
      fontWeight: CAPTION_FONT_WEIGHT,
    }).fontSize,
  );

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {/* Tepi bawah caption = SAFE.bottom (y 1248). Lebar penuh + textAlign center,
          bukan left:50% + translateX(-50%) yang terpotong di tepi layar. */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 1920 - SAFE.bottom,
          textAlign: "center",
          overflow: "visible",
          opacity,
        }}
      >
        <span
          style={{
            fontFamily: CAPTION_FONT_FAMILY,
            fontWeight: CAPTION_FONT_WEIGHT,
            fontSize,
            lineHeight: 1.15,
            color: PALETTE.text,
            textShadow: "0 4px 18px rgba(0,0,0,0.7)",
          }}
        >
          {group.text}
        </span>
      </div>
    </AbsoluteFill>
  );
};
