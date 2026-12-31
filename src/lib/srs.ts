import { langInfo } from "@/lib/languages";
import type { Mistake, Passage, Rating, SrsState } from "@/lib/data/types";
import { mistakeWeight } from "@/lib/mistakes";

/**
 * A deliberately simple, explainable spaced-repetition scheduler inspired by
 * SM-2. It is a study aid, not a guarantee of retention.
 *
 *  - difficult   → see it again tomorrow, ease drops, counts as a lapse
 *  - challenging → interval grows slowly (×1.2), ease drops slightly
 *  - good        → 1 day, then 3 days, then interval × ease
 *  - easy        → like good but with a 1.3× bonus, ease rises
 */
export const MIN_EASE = 1.3;
export const MAX_EASE = 3.0;
export const MAX_INTERVAL = 365;
const DAY = 86_400_000;

export const RATINGS: Rating[] = ["difficult", "challenging", "good", "easy"];

export function newSrs(now: Date = new Date()): SrsState {
  return { due: addDays(now, 1).toISOString(), interval: 0, ease: 2.5, reps: 0, lapses: 0, lastReviewed: null };
}

export function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * DAY);
}

export function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const round2 = (v: number) => Math.round(v * 100) / 100;

export function nextInterval(state: SrsState, rating: Rating): number {
  const { interval, ease, reps } = state;
  switch (rating) {
    case "difficult":
      return 1;
    case "challenging":
      return clamp(Math.max(1, Math.round(interval * 1.2)), 1, MAX_INTERVAL);
    case "good":
      if (reps === 0) return 1;
      if (reps === 1) return 3;
      return clamp(Math.max(interval + 1, Math.round(interval * ease)), 1, MAX_INTERVAL);
    case "easy":
      if (reps === 0) return 3;
      if (reps === 1) return 5;
      return clamp(Math.max(interval + 2, Math.round(interval * ease * 1.3)), 1, MAX_INTERVAL);
  }
}

export function schedule(state: SrsState | null, rating: Rating, now: Date = new Date()): SrsState {
  const s = state ?? newSrs(now);
  const interval = nextInterval(s, rating);
  const easeDelta = { difficult: -0.2, challenging: -0.15, good: 0, easy: 0.15 }[rating];
  return {
    due: addDays(startOfDay(now), interval).toISOString(),
    interval,
    ease: round2(clamp(s.ease + easeDelta, MIN_EASE, MAX_EASE)),
    reps: rating === "difficult" ? 0 : s.reps + 1,
    lapses: rating === "difficult" ? s.lapses + 1 : s.lapses,
    lastReviewed: now.toISOString(),
  };
}

/** Preview of the interval each rating would give, for button labels. */
export function previewIntervals(state: SrsState | null): Record<Rating, number> {
  const s = state ?? newSrs();
  return {
    difficult: nextInterval(s, "difficult"),
    challenging: nextInterval(s, "challenging"),
    good: nextInterval(s, "good"),
    easy: nextInterval(s, "easy"),
  };
}

export function isDue(state: SrsState | null, now: Date = new Date()): boolean {
  if (!state) return false;
  return new Date(state.due).getTime() <= endOfDay(now).getTime();
}

export function endOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}

export function daysOverdue(state: SrsState, now: Date = new Date()): number {
  return Math.floor((startOfDay(now).getTime() - startOfDay(new Date(state.due)).getTime()) / DAY);
}

const STATUS_WEIGHT: Record<Passage["status"], number> = { difficult: 3, learning: 2, familiar: 1, mastered: 0 };

/**
 * Higher = review sooner. Overdue and difficult passages come first; recent
 * forgotten words and difficult-ayah marks inside the passage raise it further.
 */
export function priority(p: Passage, now: Date = new Date(), mistakes?: Mistake[]): number {
  if (!p.srs) return -Infinity;
  const overdue = Math.max(0, daysOverdue(p.srs, now));
  return overdue * 2 + STATUS_WEIGHT[p.status] * 1.5 + p.srs.lapses + (3 - Math.min(p.srs.ease, 3)) + mistakeWeight(mistakes, p, now) * 1.2;
}

export function revisionQueue(passages: Passage[], now: Date = new Date(), mistakes?: Mistake[]): Passage[] {
  return passages.filter((p) => isDue(p.srs, now)).sort((a, b) => priority(b, now, mistakes) - priority(a, now, mistakes));
}

/** Estimated minutes to review a passage aloud (≈ 0.6 min per ayah, at least 1). */
export const reviewMinutes = (p: Pick<Passage, "from" | "to">) => Math.max(1, Math.round((p.to - p.from + 1) * 0.6));

export type QuickReason = "overdue" | "due" | "mistakes" | "difficult";

/**
 * A focused review that fits in about `budget` minutes: due passages by
 * priority first (overdue and mistake-heavy ones lead), then — if time remains —
 * not-yet-due passages with recent mistakes or a difficult/learning status.
 */
export function quickReviewSet(passages: Passage[], mistakes: Mistake[] | undefined, now: Date = new Date(), budget = 5): { passage: Passage; reason: QuickReason }[] {
  const out: { passage: Passage; reason: QuickReason }[] = [];
  let used = 0;
  const take = (p: Passage, reason: QuickReason) => {
    const m = reviewMinutes(p);
    if (out.length > 0 && used + m > budget) return false;
    out.push({ passage: p, reason });
    used += m;
    return true;
  };
  for (const p of revisionQueue(passages, now, mistakes)) {
    if (used >= budget) break;
    const reason: QuickReason = p.srs && daysOverdue(p.srs, now) > 0 ? "overdue" : mistakeWeight(mistakes, p, now) > 0 ? "mistakes" : "due";
    take(p, reason);
  }
  const extra = passages
    .filter((p) => p.srs && !out.some((o) => o.passage.id === p.id) && (mistakeWeight(mistakes, p, now) > 0 || p.status === "difficult" || p.status === "learning"))
    .sort((a, b) => mistakeWeight(mistakes, b, now) - mistakeWeight(mistakes, a, now) || STATUS_WEIGHT[b.status] - STATUS_WEIGHT[a.status]);
  for (const p of extra) {
    if (used >= budget) break;
    take(p, mistakeWeight(mistakes, p, now) > 0 ? "mistakes" : "difficult");
  }
  return out;
}

export function postpone(state: SrsState, days: number, now: Date = new Date()): SrsState {
  const base = new Date(state.due) > now ? new Date(state.due) : startOfDay(now);
  return { ...state, due: addDays(base, Math.max(1, Math.round(days))).toISOString() };
}

export function rescheduleTo(state: SrsState, date: Date): SrsState {
  return { ...state, due: startOfDay(date).toISOString() };
}

/** "3 days", "2 months", "1 year" in the learner's language. */
export function formatInterval(days: number, lang: string = "en"): string {
  const locale = langInfo(lang).locale;
  const [value, unit] = days < 30 ? [Math.max(1, days), "day"] : days < 365 ? [Math.round(days / 30), "month"] : [1, "year"];
  try {
    return new Intl.NumberFormat(locale, { style: "unit", unit, unitDisplay: "long" }).format(value);
  } catch {
    return `${value} ${unit}${value === 1 ? "" : "s"}`;
  }
}
