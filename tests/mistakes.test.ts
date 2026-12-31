import { describe, expect, it } from "vitest";
import { addOccurrence, mistakeId, mistakeWeight, recentCount, weakPoints, weakWordIndices } from "@/lib/mistakes";
import { priority, quickReviewSet, revisionQueue, newSrs, addDays, startOfDay, reviewMinutes } from "@/lib/srs";
import type { Mistake, Passage } from "@/lib/data/types";

const now = new Date("2026-06-15T10:00:00");
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000);
const passage = (id: string, surah: number, from: number, to: number, dueOffset: number, status: Passage["status"] = "familiar"): Passage => ({
  id, surah, from, to, status, confidence: null, practiceCount: 1, lastMode: "hide", resumeAyah: from,
  srs: { ...newSrs(now), due: addDays(startOfDay(now), dueOffset).toISOString(), reps: 2, interval: 3 }, createdAt: now.toISOString(), updatedAt: now.toISOString(),
});

describe("mistake records", () => {
  it("accumulates occurrences per word and keeps the original token", () => {
    let m: Mistake | undefined;
    m = addOccurrence(m, { kind: "word", surah: 112, ayah: 2, wordIndex: 1, word: "ٱلصَّمَدُ", source: "missing" }, daysAgo(3));
    m = addOccurrence(m, { kind: "word", surah: 112, ayah: 2, wordIndex: 1, source: "review" }, daysAgo(1));
    expect(m.id).toBe(mistakeId(112, 2, 1));
    expect(m.count).toBe(2);
    expect(m.word).toBe("ٱلصَّمَدُ");
    expect(m.history).toHaveLength(2);
    expect(recentCount(m, now)).toBe(2);
  });

  it("caps history and ignores old occurrences for weighting", () => {
    let m: Mistake | undefined;
    for (let i = 0; i < 25; i++) m = addOccurrence(m, { kind: "ayah", surah: 1, ayah: 5, source: "practice" }, daysAgo(60 - i));
    expect(m!.history).toHaveLength(20);
    expect(recentCount(m!, now)).toBe(0); // all older than 30 days
    expect(mistakeWeight([m!], { surah: 1, from: 1, to: 7 }, now)).toBe(0);
  });

  it("weights mistakes inside the passage only", () => {
    const a = addOccurrence(undefined, { kind: "ayah", surah: 112, ayah: 3, source: "practice" }, daysAgo(2));
    const w = addOccurrence(undefined, { kind: "word", surah: 112, ayah: 1, wordIndex: 0, word: "قُلْ", source: "missing" }, daysAgo(2));
    const other = addOccurrence(undefined, { kind: "word", surah: 113, ayah: 1, wordIndex: 0, word: "x", source: "missing" }, daysAgo(2));
    expect(mistakeWeight([a, w, other], { surah: 112, from: 1, to: 4 }, now)).toBe(2.5);
    expect(weakWordIndices([a, w, other], 112, 1)).toEqual(new Set([0]));
  });

  it("lists recurring weak points (2+ misses, recent)", () => {
    const once = addOccurrence(undefined, { kind: "ayah", surah: 1, ayah: 1, source: "practice" }, daysAgo(1));
    let twice = addOccurrence(undefined, { kind: "ayah", surah: 1, ayah: 2, source: "practice" }, daysAgo(2));
    twice = addOccurrence(twice, { kind: "ayah", surah: 1, ayah: 2, source: "practice" }, daysAgo(1));
    expect(weakPoints([once, twice], now).map((m) => m.id)).toEqual(["1:2"]);
  });
});

describe("prioritisation with mistakes", () => {
  it("raises a due passage that has recent mistakes", () => {
    const clean = passage("a", 113, 1, 5, 0);
    const shaky = passage("b", 112, 1, 4, 0);
    const mk = addOccurrence(undefined, { kind: "word", surah: 112, ayah: 2, wordIndex: 1, word: "w", source: "missing" }, daysAgo(1));
    expect(priority(shaky, now, [mk])).toBeGreaterThan(priority(shaky, now));
    expect(revisionQueue([clean, shaky], now, [mk]).map((p) => p.id)).toEqual(["b", "a"]);
  });

  it("quick review fits ~5 minutes, due first, then shaky passages", () => {
    const overdue = passage("o", 1, 1, 3, -3); // 2 min
    const due = passage("d", 113, 1, 5, 0); // 3 min
    const later = passage("l", 112, 1, 4, 5, "difficult"); // not due
    const big = passage("big", 2, 1, 20, 0); // 12 min, won't fit after others
    const set = quickReviewSet([due, later, overdue, big], [], now, 5);
    expect(set.map((s) => s.passage.id)).toEqual(["o", "d"]);
    expect(set[0].reason).toBe("overdue");
    const total = set.reduce((a, s) => a + reviewMinutes(s.passage), 0);
    expect(total).toBeLessThanOrEqual(5);
  });

  it("quick review falls back to difficult passages when nothing is due", () => {
    const later = passage("l", 112, 1, 4, 5, "difficult");
    const fine = passage("f", 113, 1, 5, 5, "mastered");
    expect(quickReviewSet([later, fine], [], now).map((s) => [s.passage.id, s.reason])).toEqual([["l", "difficult"]]);
  });

  it("always offers at least one passage even if it is longer than the budget", () => {
    const big = passage("big", 2, 1, 20, -1);
    expect(quickReviewSet([big], [], now, 5).map((s) => s.passage.id)).toEqual(["big"]);
  });
});
