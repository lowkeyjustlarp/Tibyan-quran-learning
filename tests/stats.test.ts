import { describe, expect, it } from "vitest";
import { computeStats, goalValue } from "@/lib/stats";
import { emptyUserData, type Passage } from "@/lib/data/types";
import { newSrs } from "@/lib/srs";

const now = new Date("2026-03-11T10:00:00");
const p = (id: string, surah: number, from: number, to: number, status: Passage["status"]): Passage => ({
  id, surah, from, to, status, confidence: null, practiceCount: 1, lastMode: "read", resumeAyah: from, srs: newSrs(now), createdAt: now.toISOString(), updatedAt: now.toISOString(),
});

describe("stats", () => {
  it("is all zeros for a new learner", () => {
    const s = computeStats(emptyUserData(), now);
    expect(s.ayahsPracticed).toBe(0);
    expect(s.memorizedAyahs).toBe(0);
    expect(s.reviewCompletion).toBeNull();
    expect(s.daily).toHaveLength(7);
    expect(s.weekly).toHaveLength(8);
  });

  it("counts unique ayahs and separates memorised from learning", () => {
    const d = emptyUserData();
    d.passages = [p("a", 112, 1, 4, "mastered"), p("b", 1, 1, 3, "learning"), p("c", 112, 1, 2, "learning")];
    d.sessions = [{ id: "s", type: "read", surah: 2, from: 1, to: 5, ayahs: 5, minutes: 10, mode: null, at: now.toISOString() }];
    const s = computeStats(d, now);
    expect(s.memorizedAyahs).toBe(4);
    expect(s.learningAyahs).toBe(3); // 112:1-2 already memorised, so only 1:1-3
    expect(s.ayahsPracticed).toBe(4 + 3 + 5);
    expect(s.minutesLast7).toBe(10);
  });

  it("computes goal progress from real activity", () => {
    const d = emptyUserData();
    d.sessions = [{ id: "s", type: "memorize", surah: 1, from: 1, to: 2, ayahs: 2, minutes: 12, mode: "hide", at: now.toISOString() }];
    const s = computeStats(d, now);
    expect(goalValue({ id: "g", title: "x", metric: "minutesWeekly", target: 60, createdAt: "" }, s, d, now)).toBe(12);
  });
});

describe("weekly report", () => {
  it("summarises only the chosen Monday–Sunday week", async () => {
    const { weeklyReport } = await import("@/lib/stats");
    const { addOccurrence } = await import("@/lib/mistakes");
    const d = emptyUserData();
    const wed = new Date("2026-03-11T10:00:00"); // Wednesday
    const lastWeek = new Date("2026-03-04T10:00:00");
    d.sessions = [
      { id: "1", type: "memorize", surah: 112, from: 1, to: 4, ayahs: 4, minutes: 10, mode: "hide", at: wed.toISOString() },
      { id: "2", type: "review", surah: 112, from: 1, to: 4, ayahs: 4, minutes: 3, mode: null, at: wed.toISOString() },
      { id: "3", type: "read", surah: 1, from: 1, to: 7, ayahs: 7, minutes: 6, mode: null, at: lastWeek.toISOString() },
    ];
    d.passages = [p("a", 112, 1, 4, "familiar")];
    d.passages[0].createdAt = wed.toISOString();
    d.reviews = [
      { id: "r1", passageId: "a", kind: "passage", rating: "challenging", at: wed.toISOString(), prevInterval: 1, nextInterval: 1, nextDue: wed.toISOString() },
      { id: "r0", passageId: "a", kind: "passage", rating: "good", at: lastWeek.toISOString(), prevInterval: 1, nextInterval: 3, nextDue: wed.toISOString() },
    ];
    d.mistakes = [addOccurrence(undefined, { kind: "word", surah: 112, ayah: 2, wordIndex: 1, word: "w", source: "missing" }, wed)];
    const r = weeklyReport(d, wed, wed);
    expect(r.weekStart).toBe("2026-03-09");
    expect(r.weekEnd).toBe("2026-03-15");
    expect(r.minutes).toBe(13);
    expect(r.activeDays).toBe(1);
    expect(r.ayahsPracticed).toBe(4);
    expect(r.newlyMemorized).toBe(4);
    expect(r.reviews).toBe(1);
    expect(r.ratings.challenging).toBe(1);
    expect(r.wordsMissed).toBe(1);
    expect(r.difficult.map((x) => x.passage.id)).toEqual(["a"]);
    expect(r.previous).toEqual({ minutes: 6, reviews: 1 });
  });
});
