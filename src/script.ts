import words from "./data/glass-words.json";

export type Word = { w: string; s: number; e: number };
export const sentences = words as Word[][];

/** When a sentence starts and ends, and when one of its words is spoken. */
export const said = (i: number) => ({ from: sentences[i][0].s, to: sentences[i][sentences[i].length - 1].e });
export const at = (i: number, word: string) => {
  const hit = sentences[i].find((x) => x.w.toLowerCase().replace(/[^a-z]/g, "") === word);
  if (!hit) throw new Error(`"${word}" is not in sentence ${i}`);
  return hit.s;
};
