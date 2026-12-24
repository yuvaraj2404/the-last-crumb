import words from "../data/eggs-words.json";

/** Average US price of a dozen Grade A large eggs, in dollars, January 2021 to November 2026.
 *  Source: Bureau of Labor Statistics, series APU0000708111, read from FRED on 24 December 2026.
 *  No figure was published for October 2025. */
export const PRICES: (number | null)[] = [
  1.466, 1.597, 1.625, 1.62, 1.625, 1.642, 1.642, 1.709, 1.835, 1.821, 1.718, 1.788,
  1.929, 2.005, 2.046, 2.52, 2.863, 2.707, 2.936, 3.116, 2.902, 3.419, 3.589, 4.25,
  4.823, 4.211, 3.446, 3.27, 2.666, 2.219, 2.094, 2.043, 2.065, 2.072, 2.138, 2.507,
  2.522, 2.996, 2.992, 2.864, 2.699, 2.715, 3.08, 3.204, 3.821, 3.37, 3.649, 4.146,
  4.953, 5.897, 6.227, 5.122, 4.548, 3.775, 3.599, 3.587, 3.488, null, 2.86, 2.712,
  2.577, 2.5, 2.348, 2.25, 2.191, 2.141, 2.189, 2.272, 2.272, 2.32, 2.301,
];
export const month = (year: number, m: number) => (year - 2021) * 12 + m - 1;
export const PEAK = month(2025, 3);

type Word = { w: string; s: number; e: number };
export const S = words as Word[][];
/** When a word of a sentence is spoken. */
export const at = (i: number, word: string) => {
  const hit = S[i].find((x) => x.w.toLowerCase().replace(/[^a-z]/g, "") === word);
  if (!hit) throw new Error(`"${word}" is not in sentence ${i}`);
  return hit.s;
};
