import { DAY_MS, dayKey } from "@/lib/dates";
import { MUSHAF_PAGES, lastPageOfJuz, pageOfJuz } from "@/lib/quran/mushaf";

/** One reading of the whole Quran, tracked page by page. The learner marks pages; nothing is counted automatically. */
export interface Khatam {
  startedAt: string;
  /** Days planned for the whole reading. */
  days: number;
  /** One character per page: "1" when read. */
  read: string;
  /** Pages marked on `day`. */
  day: string;
  dayCount: number;
  /** Completed readings before this one. */
  finished: number;
}

export const KHATAM_DAYS = [7, 15, 30, 60, 90, 120, 180, 240, 365] as const;

export const newKhatam = (days: number, finished = 0, now = new Date()): Khatam => ({ startedAt: now.toISOString(), days, read: "0".repeat(MUSHAF_PAGES), day: dayKey(now), dayCount: 0, finished });

export const isPageRead = (k: Khatam, page: number) => k.read[page - 1] === "1";

export function markPages(k: Khatam, pages: number[], read: boolean, now = new Date()): Khatam {
  const bits = [...k.read.padEnd(MUSHAF_PAGES, "0").slice(0, MUSHAF_PAGES)];
  const today = dayKey(now);
  let dayCount = k.day === today ? k.dayCount : 0;
  for (const p of pages) {
    if (p < 1 || p > MUSHAF_PAGES || (bits[p - 1] === "1") === read) continue;
    bits[p - 1] = read ? "1" : "0";
    dayCount = Math.max(0, dayCount + (read ? 1 : -1));
  }
  return { ...k, read: bits.join(""), day: today, dayCount };
}

const countRead = (k: Khatam, from = 1, to = MUSHAF_PAGES) => {
  let n = 0;
  for (let p = from; p <= to; p++) if (isPageRead(k, p)) n++;
  return n;
};

export function khatamStats(k: Khatam, now = new Date()) {
  const done = countRead(k);
  const today = k.day === dayKey(now) ? k.dayCount : 0;
  const start = new Date(k.startedAt);
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const elapsed = Math.max(0, Math.round((midnight(now) - midnight(start)) / DAY_MS));
  const daysLeft = Math.max(1, k.days - elapsed);
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + k.days - 1);
  let next = 1;
  while (next <= MUSHAF_PAGES && isPageRead(k, next)) next++;
  return {
    done,
    complete: done === MUSHAF_PAGES,
    today,
    /** Pages for today so that the rest still fits the planned days; missed days are spread over what is left. */
    target: Math.ceil((MUSHAF_PAGES - done + today) / daysLeft),
    end,
    nextPage: Math.min(next, MUSHAF_PAGES),
  };
}

export function juzProgress(k: Khatam | null, juz: number) {
  const from = pageOfJuz(juz);
  const to = lastPageOfJuz(juz);
  return { done: k ? countRead(k, from, to) : 0, total: to - from + 1 };
}
