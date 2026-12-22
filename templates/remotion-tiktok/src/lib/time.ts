import { FPS } from "../data/config";

/** Detik -> frame. Semua timing di kode memakai ini, bukan angka frame manual. */
export const f = (seconds: number): number => Math.round(seconds * FPS);
