/**
 * Satu entri = satu kata, dalam detik, dari SRT/VTT.
 * Jangan mengarang timestamp: isi dari transkrip asli.
 * Contoh di bawah hanya placeholder agar template bisa dirender.
 */
export type Word = { id: string; text: string; start: number; end: number };

export const WORDS: Word[] = [
  { id: "w0", text: "Ini", start: 0.3, end: 0.6 },
  { id: "w1", text: "contoh", start: 0.6, end: 1.1 },
  { id: "w2", text: "caption", start: 1.1, end: 1.7 },
  { id: "w3", text: "template", start: 1.9, end: 2.5 },
  { id: "w4", text: "Remotion.", start: 2.5, end: 3.2 },
];
