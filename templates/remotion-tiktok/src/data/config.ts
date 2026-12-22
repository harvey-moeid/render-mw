/**
 * Satu-satunya tempat nilai proyek. Ubah di sini, jangan di file lain.
 * Semua nilai konstan (deterministik): tidak ada yang dibaca saat render.
 */

// Harus sama persis dengan kolom "Composition ID" di dashboard Render Studio.
// Hanya huruf, angka, minus.
export const COMPOSITION_ID = "Tiktok-Video";

export const FPS = 30;
export const WIDTH = 1080;
export const HEIGHT = 1920;

// Durasi audio (detik) -> frame, dibulatkan ke atas agar ekor audio tidak terpotong.
// Tulis angka tetap; jangan membaca durasi audio saat render.
export const AUDIO_SECONDS = 6;
export const DURATION_IN_FRAMES = Math.ceil(AUDIO_SECONDS * FPS);

// Path relatif terhadap public/. null = tanpa audio (aman untuk uji render).
export const AUDIO_FILE: string | null = null; // contoh: "audio/narasi.wav"
export const AUDIO_VOLUME = 1;

// Maksimal dua font. File ada di public/fonts/. Kosong = font sistem (sans-serif).
export const FONTS: { family: string; file: string; weight: string }[] = [
  // { family: "Poppins", file: "fonts/Poppins-Bold.woff2", weight: "700" },
];
export const CAPTION_FONT_FAMILY = FONTS[0]?.family ?? "sans-serif";
export const CAPTION_FONT_WEIGHT = 700;

export const PALETTE = {
  bg: "#0B0D12",
  bgSoft: "#161A24",
  text: "#FFFFFF",
  accent: "#7C5CFF",
  accent2: "#FFB84D",
} as const;

// Area aman TikTok pada 1080x1920. Semua teks dan elemen penting di dalamnya.
export const SAFE = { top: 288, bottom: 1248, left: 120, right: 888 } as const;
