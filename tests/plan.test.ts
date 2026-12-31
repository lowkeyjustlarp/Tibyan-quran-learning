import { describe, expect, it } from "vitest";
import { generateDailyPlan, suggestNextRange } from "@/lib/plan";
import { defaultPreferences, emptyUserData, type Passage } from "@/lib/data/types";
import { addDays, newSrs, startOfDay } from "@/lib/srs";
import type { SurahMeta } from "@/lib/quran/types";

const now = new Date("2026-03-10T09:00:00");
const surahs: SurahMeta[] = [
  { number: 1, nameArabic: "", transliteration: "Al-Faatiha", translation: "The Opening", revelationType: "Meccan", ayahCount: 7 },
  { number: 112, nameArabic: "", transliteration: "Al-Ikhlaas", translation: "Sincerity", revelationType: "Meccan", ayahCount: 4 },
  { number: 113, nameArabic: "", transliteration: "Al-Falaq", translation: "The Dawn", revelationType: "Meccan", ayahCount: 5 },
];
const mk = (p: Partial<Passage>): Passage => ({
  id: "1:1-3", surah: 1, from: 1, to: 3, status: "learning", confidence: null, practiceCount: 1, lastMode: "hide", resumeAyah: 2,
  srs: newSrs(now), createdAt: now.toISOString(), updatedAt: now.toISOString(), ...p,
});

describe("daily plan", () => {
  it("never exceeds the learner's daily time", () => {
    for (const minutes of [5, 10, 15, 30, 60]) {
      const prefs = { ...defaultPreferences(), dailyMinutes: minutes, focuses: ["memorization", "understanding", "vocabulary"] as const };
      const plan = generateDailyPlan({ ...prefs, focuses: [...prefs.focuses] }, emptyUserData(), surahs, now);
      expect(plan.total).toBeLessThanOrEqual(minutes);
      expect(plan.items.length).toBeGreaterThan(0);
    }
  });

  it("puts due reviews first and explains why", () => {
    const data = emptyUserData();
    data.passages = [mk({ srs: { ...newSrs(now), due: addDays(startOfDay(now), -2).toISOString() } })];
    const plan = generateDailyPlan(defaultPreferences(), data, surahs, now);
    expect(plan.items[0].kind).toBe("review");
    expect(plan.items[0].reason).toMatch(/past its review date/);
  });

  it("resumes an in-progress passage before suggesting new ayahs", () => {
    const data = emptyUserData();
    data.passages = [mk({ status: "learning" })];
    const plan = generateDailyPlan({ ...defaultPreferences(), focuses: ["memorization"] }, data, surahs, now);
    const memo = plan.items.find((i) => i.kind === "memorize");
    expect(memo?.title).toMatch(/Continue/);
  });

  it("reduces new material after a run of difficult reviews", () => {
    const data = emptyUserData();
    data.reviews = Array.from({ length: 4 }, (_, i) => ({ id: `r${i}`, passageId: "x", kind: "passage" as const, rating: "difficult" as const, at: now.toISOString(), prevInterval: 1, nextInterval: 1, nextDue: now.toISOString() }));
    const plan = generateDailyPlan({ ...defaultPreferences(), focuses: ["memorization"] }, data, surahs, now);
    expect(plan.notes.join(" ")).toMatch(/fewer new ayahs/);
  });

  it("respects items skipped today", () => {
    const prefs = { ...defaultPreferences(), planDismissed: { date: "2026-03-10", ids: ["reflect"] } };
    const plan = generateDailyPlan(prefs, emptyUserData(), surahs, now);
    expect(plan.items.some((i) => i.id === "reflect")).toBe(false);
  });

  it("continues the focus surah after already-covered ayahs", () => {
    const data = emptyUserData();
    data.passages = [mk({ surah: 1, from: 1, to: 3 })];
    const r = suggestNextRange({ ...defaultPreferences(), focusSurah: 1 }, data, surahs, 3);
    expect(r).toMatchObject({ surah: 1, from: 4, to: 6 });
  });
});
