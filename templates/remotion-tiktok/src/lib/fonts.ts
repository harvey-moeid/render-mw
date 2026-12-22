import { loadFont } from "@remotion/fonts";
import { staticFile } from "remotion";
import { FONTS } from "../data/config";

/**
 * Muat font dari public/fonts/ lewat staticFile().
 * loadFont menahan render sampai font siap. Dipanggil sekali di Root.tsx.
 */
export const loadProjectFonts = (): void => {
  for (const font of FONTS) {
    void loadFont({
      family: font.family,
      url: staticFile(font.file),
      weight: font.weight,
    });
  }
};
