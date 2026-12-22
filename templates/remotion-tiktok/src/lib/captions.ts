import type { Word } from "../data/transcript";

export type CaptionGroup = {
  words: Word[];
  text: string;
  /** detik; grup dibuka pada/ sebelum kata pertama, ditutup pada/ sesudah kata terakhir */
  start: number;
  end: number;
};

const SENTENCE_END = /[.!?…]$/;

/**
 * Kelompokkan kata menjadi grup caption.
 * Potong di akhir kalimat, jeda >= minGap detik, atau batas maxWords.
 * Panduan maxWords: 2-3 energi tinggi, 3-5 percakapan, 4-6 tenang.
 */
export const groupWords = (
  words: Word[],
  maxWords = 4,
  minGap = 0.15,
): CaptionGroup[] => {
  const groups: CaptionGroup[] = [];
  let current: Word[] = [];

  const flush = () => {
    if (current.length === 0) return;
    groups.push({
      words: current,
      text: current.map((w) => w.text).join(" "),
      start: current[0].start,
      end: current[current.length - 1].end,
    });
    current = [];
  };

  words.forEach((word, i) => {
    current.push(word);
    const next = words[i + 1];
    const endsSentence = SENTENCE_END.test(word.text);
    const gap = next ? next.start - word.end : Infinity;
    if (current.length >= maxWords || endsSentence || gap >= minGap) flush();
  });
  flush();
  return groups;
};
