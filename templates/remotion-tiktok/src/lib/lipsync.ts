import { WORDS } from "../data/transcript";
import { FPS } from "../data/config";

/**
 * Lip-sync sederhana: buka-tutup selama ada kata diucapkan, diam saat jeda.
 * BUKAN lip-sync fonem. Fungsi murni dari frame GLOBAL (detik = frame / FPS).
 * Hasil 0 (tertutup) .. 1 (terbuka penuh).
 */
export const mouthOpen = (globalFrame: number): number => {
  const t = globalFrame / FPS;
  const speaking = WORDS.some((w) => t >= w.start && t < w.end);
  if (!speaking) return 0;
  // ~5 siklus per detik, tidak terlalu cepat.
  const phase = Math.sin(t * Math.PI * 2 * 5);
  return 0.35 + 0.65 * Math.abs(phase);
};
