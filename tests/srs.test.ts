import { describe, expect, it } from "vitest";
import { addDays, isDue, newSrs, nextInterval, postpone, previewIntervals, priority, rescheduleTo, revisionQueue, schedule, startOfDay, MIN_EASE } from "@/lib/srs";
import type { Passage } from "@/lib/data/types";

const now = new Date("2026-03-10T09:00:00");

describe("srs scheduler", () => {
  it("new items are first due tomorrow", () => {
    const s = newSrs(now);
    expect(new Date(s.due).getDate()).toBe(11);
    expect(isDue(s, now)).toBe(false);
    expect(isDue(s, addDays(now, 1))).toBe(true);
  });

  it("good grows 1 → 3 → interval × ease", () => {
    let s = schedule(null, "good", now);
    expect(s.interval).toBe(1);
    s = schedule(s, "good", now);
    expect(s.interval).toBe(3);
    s = schedule(s, "good", now);
    expect(s.interval).toBe(Math.round(3 * 2.5));
  });

  it("difficult resets reps, counts a lapse, lowers ease, returns tomorrow", () => {
    const base = { ...newSrs(now), interval: 20, reps: 4, ease: 2.5 };
    const s = schedule(base, "difficult", now);
    expect(s.interval).toBe(1);
    expect(s.reps).toBe(0);
    expect(s.lapses).toBe(1);
    expect(s.ease).toBeCloseTo(2.3);
    expect(s.due).toBe(addDays(startOfDay(now), 1).toISOString());
  });

  it("ease never drops below the minimum", () => {
    let s = newSrs(now);
    for (let i = 0; i < 20; i++) s = schedule(s, "difficult", now);
    expect(s.ease).toBe(MIN_EASE);
  });

  it("orders ratings: difficult ≤ challenging ≤ good ≤ easy", () => {
    const s = { ...newSrs(now), interval: 10, reps: 3, ease: 2.5 };
    const p = previewIntervals(s);
    expect(p.difficult).toBeLessThanOrEqual(p.challenging);
    expect(p.challenging).toBeLessThanOrEqual(p.good);
    expect(p.good).toBeLessThanOrEqual(p.easy);
  });

  it("caps intervals at a year", () => {
    expect(nextInterval({ ...newSrs(now), interval: 300, reps: 9, ease: 3 }, "easy")).toBe(365);
  });

  it("postpone and reschedule move the due date", () => {
    const s = { ...newSrs(now), due: now.toISOString() };
    expect(new Date(postpone(s, 3, now).due).getTime()).toBeGreaterThan(addDays(now, 2).getTime());
    const target = new Date("2026-04-01T15:00:00");
    expect(rescheduleTo(s, target).due).toBe(startOfDay(target).toISOString());
  });
});

const passage = (id: string, dueOffsetDays: number, status: Passage["status"], lapses = 0): Passage => ({
  id,
  surah: 1,
  from: 1,
  to: 3,
  status,
  confidence: null,
  practiceCount: 1,
  lastMode: "hide",
  resumeAyah: 1,
  srs: { ...newSrs(now), due: addDays(startOfDay(now), dueOffsetDays).toISOString(), lapses },
  createdAt: now.toISOString(),
  updatedAt: now.toISOString(),
});

describe("revision queue", () => {
  it("includes only due passages and prioritises overdue + difficult", () => {
    const q = revisionQueue([passage("a", 0, "familiar"), passage("b", -5, "familiar"), passage("c", 0, "difficult", 2), passage("d", 3, "difficult")], now);
    expect(q.map((p) => p.id)).toEqual(["b", "c", "a"]);
    expect(priority(passage("x", -5, "familiar"), now)).toBeGreaterThan(priority(passage("y", 0, "familiar"), now));
  });
});
