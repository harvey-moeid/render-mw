import type React from "react";
import { DURATION_IN_FRAMES } from "./config";
import { f } from "../lib/time";
import { S01 } from "../scenes/S01";

/**
 * Daftar scene. Tiap scene hanya menyebut detik AKHIR-nya; awalnya = akhir scene
 * sebelumnya. Slot berurutan, tanpa celah, dan scene terakhir menutup seluruh
 * durasi (DURATION_IN_FRAMES). Tambah scene: buat src/scenes/SXX.tsx lalu
 * tambahkan satu baris di sini.
 */
export type SceneProps = { startFrame: number };

type SceneDef = { id: string; endSec: number; Component: React.FC<SceneProps> };

export const SCENES: SceneDef[] = [
  { id: "S01", endSec: 6, Component: S01 },
];

export type Slot = { id: string; from: number; durationInFrames: number; Component: React.FC<SceneProps> };

export const buildSlots = (): Slot[] => {
  let from = 0;
  const slots = SCENES.map((scene, i) => {
    const isLast = i === SCENES.length - 1;
    const end = isLast ? DURATION_IN_FRAMES : f(scene.endSec);
    const slot: Slot = {
      id: scene.id,
      from,
      durationInFrames: end - from,
      Component: scene.Component,
    };
    from = end;
    return slot;
  });
  // Pemeriksaan deterministik: gagal cepat bila ada slot kosong/negatif.
  slots.forEach((s) => {
    if (s.durationInFrames <= 0) {
      throw new Error(`Scene ${s.id}: durasi ${s.durationInFrames} frame. Periksa endSec di storyboard.ts.`);
    }
  });
  return slots;
};
