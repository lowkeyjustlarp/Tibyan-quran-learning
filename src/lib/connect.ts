import { mulberry32 } from "@/lib/practice";
import { normalizeArabic } from "@/lib/quran/search";
import { toWords } from "@/lib/quran/words";

/**
 * "Connect the ayahs": given one ayah, find the one that follows it. Options
 * show the opening words exactly as stored; nothing here writes or changes
 * Quranic text.
 */
export interface QuizAyah {
  /** Global ayah number. */
  g: number;
  surah: number;
  n: number;
  ar: string;
}

export interface ConnectQuestion {
  prompt: QuizAyah;
  answer: QuizAyah;
  options: QuizAyah[];
}

export const ROUND = 10;
const OPENING_WORDS = 8;

/** The first words of an ayah, and whether more follows. */
export function opening(text: string): { text: string; more: boolean } {
  const words = toWords(text);
  return { text: words.slice(0, OPENING_WORDS).join(" "), more: words.length > OPENING_WORDS };
}

const openingKey = (a: QuizAyah) => normalizeArabic(opening(a.ar).text);

function shuffle<T>(list: T[], rnd: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Builds a round from `scope`; `pool` (which includes the scope) supplies the
 * wrong options. An ayah whose wording repeats in its surah is never asked
 * about, because more than one ayah could follow it.
 */
export function buildRound(scope: QuizAyah[], pool: QuizAyah[], seed: number, count = ROUND): ConnectQuestion[] {
  const rnd = mulberry32(seed);
  const inScope = new Map(scope.map((a) => [a.g, a]));
  const seen = new Map<string, number>();
  const textKey = (a: QuizAyah) => `${a.surah}|${normalizeArabic(a.ar)}`;
  for (const a of pool) seen.set(textKey(a), (seen.get(textKey(a)) ?? 0) + 1);

  const out: ConnectQuestion[] = [];
  for (const prompt of shuffle(scope, rnd)) {
    if (out.length === count) break;
    const answer = inScope.get(prompt.g + 1);
    if (!answer || answer.surah !== prompt.surah || (seen.get(textKey(prompt)) ?? 0) > 1) continue;
    const used = new Set([openingKey(answer), openingKey(prompt)]);
    const wrong: QuizAyah[] = [];
    // Ayahs of the same surah are the believable mistakes, so they come first.
    for (const a of [...shuffle(pool.filter((x) => x.surah === prompt.surah), rnd), ...shuffle(pool.filter((x) => x.surah !== prompt.surah), rnd)]) {
      if (wrong.length === 3) break;
      const key = openingKey(a);
      if (used.has(key)) continue;
      used.add(key);
      wrong.push(a);
    }
    if (wrong.length < 3) continue;
    out.push({ prompt, answer, options: shuffle([answer, ...wrong], rnd) });
  }
  return out;
}

export type ConnectScope = { kind: "mine"; passages: { surah: number; from: number; to: number }[] } | { kind: "surah"; surah: number } | { kind: "juz"; juz: number };

/** Surahs next to this one; they fill the options when a surah is very short. */
export const neighbours = (surah: number) => [surah - 2, surah - 1, surah + 1, surah + 2].filter((s) => s >= 1 && s <= 114);
