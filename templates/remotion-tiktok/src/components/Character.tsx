import React, { useId } from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { PALETTE } from "../data/config";
import { mouthOpen } from "../lib/lipsync";

type Props = {
  /** frame GLOBAL (frame lokal Sequence + startFrame scene) */
  globalFrame: number;
  /** skala keseluruhan */
  scale?: number;
};

/**
 * PLACEHOLDER karakter. Ganti isi <svg> dengan SVG karakter asli yang diubah
 * menjadi JSX (atribut camelCase, style berupa objek). Pertahankan bentuk,
 * proporsi, dan warna aslinya. Bagian yang bergerak dipisah dalam <g> sendiri.
 * Setiap ID di dalam SVG (gradient, clipPath, mask, filter) diberi prefiks
 * `useId()` agar unik per instance.
 */
export const Character: React.FC<Props> = ({ globalFrame, scale = 1 }) => {
  const uid = useId().replace(/:/g, "");
  const localFrame = useCurrentFrame();

  const open = mouthOpen(globalFrame);

  // Napas ringan: fungsi murni dari frame. Kepala memimpin, badan menyusul (offset).
  const headBob = Math.sin((localFrame / 30) * Math.PI * 2 * 0.6) * 6;
  const bodyBob = Math.sin(((localFrame - 4) / 30) * Math.PI * 2 * 0.6) * 3;

  // Kedip: menutup sebentar tiap ~3 detik.
  const phase = localFrame % 90;
  const eyeScaleY = interpolate(phase, [0, 4, 8], [1, 0.1, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <svg
      width={420 * scale}
      height={520 * scale}
      viewBox="0 0 420 520"
      style={{ overflow: "visible" }}
    >
      <defs>
        <linearGradient id={`${uid}-skin`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFD9B3" />
          <stop offset="100%" stopColor="#F2B887" />
        </linearGradient>
      </defs>
      <g transform={`translate(0 ${bodyBob})`}>
        <rect x="110" y="300" width="200" height="200" rx="60" fill={PALETTE.accent} />
      </g>
      <g transform={`translate(0 ${headBob})`}>
        <circle cx="210" cy="190" r="130" fill={`url(#${uid}-skin)`} />
        <g transform={`translate(150 170) scale(1 ${eyeScaleY})`}>
          <ellipse cx="0" cy="0" rx="14" ry="18" fill="#1B1B1B" />
        </g>
        <g transform={`translate(270 170) scale(1 ${eyeScaleY})`}>
          <ellipse cx="0" cy="0" rx="14" ry="18" fill="#1B1B1B" />
        </g>
        <ellipse cx="210" cy="252" rx="34" ry={4 + open * 26} fill="#7A2E2E" />
      </g>
    </svg>
  );
};
