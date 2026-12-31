import type { Mistake, Passage } from "@/lib/data/types";
import { DAY_MS } from "@/lib/dates";

/** Window in which mistakes still influence scheduling. */
export const MISTAKE_WINDOW_DAYS = 30;
export const HISTORY_CAP = 20;

export const mistakeId = (surah: number, ayah: number, wordIndex: number | null) => (wordIndex == null ? `${surah}:${ayah}` : `${surah}:${ayah}:w${wordIndex}`);

/** Adds one occurrence to an existing record (or creates one). Pure. */
export function addOccurrence(
  existing: Mistake | undefined,
  m: { kind: Mistake["kind"]; surah: number; ayah: number; wordIndex?: number | null; word?: string | null; source: Mistake["source"] },
  now: Date = new Date(),
): Mistake {
  const at = now.toISOString();
  const wordIndex = m.kind === "word" ? (m.wordIndex ?? null) : null;
  return {
    id: mistakeId(m.surah, m.ayah, wordIndex),
    kind: m.kind,
    surah: m.surah,
    ayah: m.ayah,
    wordIndex,
    word: m.kind === "word" ? (m.word ?? existing?.word ?? null) : null,
    count: (existing?.count ?? 0) + 1,
    firstAt: existing?.firstAt ?? at,
    lastAt: at,
    history: [...(existing?.history ?? []), at].slice(-HISTORY_CAP),
    source: m.source,
  };
}

/** Occurrences within the recent window. */
export function recentCount(m: Mistake, now: Date = new Date()): number {
  const since = now.getTime() - MISTAKE_WINDOW_DAYS * DAY_MS;
  return m.history.filter((h) => new Date(h).getTime() >= since).length;
}

export const inPassage = (m: Mistake, p: Pick<Passage, "surah" | "from" | "to">) => m.surah === p.surah && m.ayah >= p.from && m.ayah <= p.to;

/**
 * Scheduling weight from recent mistakes inside a passage: each recent forgotten
 * word counts 1, each recent difficult-ayah mark 1.5. Capped so a single
 * passage cannot dominate the queue forever.
 */
export function mistakeWeight(mistakes: Mistake[] | undefined, p: Pick<Passage, "surah" | "from" | "to">, now: Date = new Date()): number {
  if (!mistakes?.length) return 0;
  let w = 0;
  for (const m of mistakes) if (inPassage(m, p)) w += recentCount(m, now) * (m.kind === "ayah" ? 1.5 : 1);
  return Math.min(8, w);
}

/** Recurring weak points: missed at least twice, most recent-and-frequent first. */
export function weakPoints(mistakes: Mistake[], now: Date = new Date(), limit = 8): Mistake[] {
  return mistakes
    .filter((m) => m.count >= 2 && recentCount(m, now) > 0)
    .sort((a, b) => recentCount(b, now) - recentCount(a, now) || b.count - a.count || b.lastAt.localeCompare(a.lastAt))
    .slice(0, limit);
}

/** Word indices in an ayah that were forgotten before (to highlight them). */
export function weakWordIndices(mistakes: Mistake[], surah: number, ayah: number): Set<number> {
  const out = new Set<number>();
  for (const m of mistakes) if (m.kind === "word" && m.surah === surah && m.ayah === ayah && m.wordIndex != null) out.add(m.wordIndex);
  return out;
}
