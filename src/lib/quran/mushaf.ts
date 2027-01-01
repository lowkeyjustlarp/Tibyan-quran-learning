import index from "./mushafIndex.json";

/** Page-by-page mushaf: the 604-page Madinah layout (1405H) with the Tanzil text. Built by scripts/build-mushaf.mjs. */

export const MUSHAF_PAGES = 604;
export const PAGES_PER_FILE = 20;
export const MUSHAF_FILES = Math.ceil(MUSHAF_PAGES / PAGES_PER_FILE);
export const TOTAL_AYAHS = 6236;

/** [ayah number, its words on this line, 1 when the ayah's number follows] */
export type MushafRun = [number, string[], 0 | 1];
export type MushafLine = { s: number; runs: MushafRun[]; t?: undefined } | { t: "surah"; s: number } | { t: "basmala"; s: number; text: string };
export interface MushafFile {
  from: number;
  pages: MushafLine[][];
}

export const mushafFileOf = (page: number) => Math.floor((page - 1) / PAGES_PER_FILE) + 1;
export const mushafFilePath = (file: number) => `/quran-data/mushaf/${file}.json`;
export const clampPage = (p: number) => (Number.isFinite(p) ? Math.min(MUSHAF_PAGES, Math.max(1, Math.round(p))) : 1);

/** Global number (1–6236) of each surah's first ayah. */
const SURAH_START = index.counts.reduce<number[]>((out, n) => [...out, out[out.length - 1] + n], [1]);

/** Index of the last value that is not greater than `x`. */
function lastAtMost(sorted: number[], x: number) {
  let lo = 0;
  let hi = sorted.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (sorted[mid] <= x) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

export const globalAyah = (surah: number, ayah: number) => SURAH_START[surah - 1] + ayah - 1;

export function ayahOfGlobal(g: number): { surah: number; ayah: number } {
  const i = lastAtMost(SURAH_START, Math.min(g, TOTAL_AYAHS));
  return { surah: i + 1, ayah: g - SURAH_START[i] + 1 };
}

export const pageOfGlobal = (g: number) => lastAtMost(index.starts, g) + 1;
export const firstAyahOfPage = (page: number) => index.starts[page - 1];
export const lastAyahOfPage = (page: number) => (page < MUSHAF_PAGES ? index.starts[page] - 1 : TOTAL_AYAHS);
export const juzOfPage = (page: number) => lastAtMost(index.juz, page) + 1;
export const pageOfJuz = (juz: number) => index.juz[juz - 1];
export const lastPageOfJuz = (juz: number) => (juz < 30 ? index.juz[juz] - 1 : MUSHAF_PAGES);
export const pageOfSurah = (surah: number) => index.surahs[surah - 1];
/** The surah being read at the top of the page. */
export const surahOfPage = (page: number) => ayahOfGlobal(firstAyahOfPage(page)).surah;

/** Parses "s:a"; null when that ayah does not exist. */
export function parseMushafAyah(key: string | null): number | null {
  const m = key?.match(/^(\d{1,3}):(\d{1,3})$/);
  if (!m) return null;
  const [s, a] = [Number(m[1]), Number(m[2])];
  return s >= 1 && s <= 114 && a >= 1 && a <= index.counts[s - 1] ? globalAyah(s, a) : null;
}

/** A printed mushaf opens from the right: odd pages on the right, even pages on the left. */
export const spreadOf = (page: number): [right: number, left: number] => (page % 2 ? [page, page + 1] : [page - 1, page]);

export const arabicDigits = (n: number) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);
export const ayahEnd = (n: number) => `\u06DD${arabicDigits(n)}`;
