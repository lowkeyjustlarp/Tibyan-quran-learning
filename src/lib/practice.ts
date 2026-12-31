import { normalizeArabic } from "@/lib/quran/search";

/**
 * Helpers for memorisation exercises. These never modify Quranic text: tokens
 * are the original words split on whitespace, and a "blank" is only a display
 * decision about which original token to hide.
 */
export interface Token {
  index: number;
  text: string;
  /** Pause marks and other symbols that are not words are never blanked. */
  isWord: boolean;
}

const LETTER = /[\u0621-\u064A\u0671-\u06D3]/;

export function tokenize(text: string): Token[] {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((t, index) => ({ index, text: t, isWord: LETTER.test(t) }));
}

/** Small deterministic PRNG so a given seed always hides the same words. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Chooses which word indices to hide: about `ratio` of the words, at least one. */
export function pickBlanks(tokens: Token[], ratio: number, seed: number): number[] {
  const words = tokens.filter((t) => t.isWord && normalizeArabic(t.text).length > 1);
  if (!words.length) return [];
  const rnd = mulberry32(seed);
  const count = Math.max(1, Math.min(words.length, Math.round(words.length * ratio)));
  const pool = [...words];
  const chosen: number[] = [];
  while (chosen.length < count && pool.length) {
    const i = Math.floor(rnd() * pool.length);
    chosen.push(pool.splice(i, 1)[0].index);
  }
  return chosen.sort((a, b) => a - b);
}

/** Multiple-choice options for a blank: the original word plus distractors from the same passage. */
export function choicesFor(answer: string, passageWords: string[], seed: number, n = 4): string[] {
  const key = normalizeArabic(answer);
  const seen = new Set([key]);
  const distractors: string[] = [];
  const rnd = mulberry32(seed);
  const pool = [...passageWords];
  while (pool.length && distractors.length < n - 1) {
    const w = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
    const k = normalizeArabic(w);
    if (k.length > 1 && !seen.has(k)) {
      seen.add(k);
      distractors.push(w);
    }
  }
  const all = [...distractors];
  all.splice(Math.floor(rnd() * (all.length + 1)), 0, answer);
  return all;
}

export function isSameWord(a: string, b: string): boolean {
  return normalizeArabic(a) === normalizeArabic(b);
}
