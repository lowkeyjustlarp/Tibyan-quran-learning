import { describe, expect, it } from "vitest";
import { LEARNING_PATHS, isStepDone, pathProgress, reviewDays } from "@/lib/paths";
import { emptyUserData, type Passage, type UserData } from "@/lib/data/types";

const passage = (surah: number, from = 1, to = 3): Passage => ({
  id: `${surah}:${from}-${to}`,
  surah,
  from,
  to,
  status: "learning",
  confidence: null,
  practiceCount: 1,
  lastMode: "hide",
  resumeAyah: from,
  srs: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
});

const path = (id: string) => LEARNING_PATHS.find((p) => p.id === id)!;
const step = (pid: string, sid: string) => path(pid).steps.find((s) => s.id === sid)!;

describe("learning paths", () => {
  it("defines the six built-in paths with unique step ids", () => {
    expect(LEARNING_PATHS).toHaveLength(6);
    for (const p of LEARNING_PATHS) expect(new Set(p.steps.map((s) => s.id)).size).toBe(p.steps.length);
  });

  it("auto-completes from real stored activity only", () => {
    const d: UserData = emptyUserData();
    expect(isStepDone(step("memorization-habit", "m-112"), undefined, d)).toBe(false);
    d.passages.push(passage(112, 1, 4));
    expect(isStepDone(step("memorization-habit", "m-112"), undefined, d)).toBe(true);
    expect(isStepDone(step("basics", "bookmark"), undefined, d)).toBe(false);
    d.bookmarks.push({ id: "1:1", surah: 1, ayah: 1, note: "", createdAt: "" });
    expect(isStepDone(step("basics", "bookmark"), undefined, d)).toBe(true);
  });

  it("counts understanding sessions that cover the ayah", () => {
    const d = emptyUserData();
    d.sessions.push({ id: "s", type: "understand", surah: 2, from: 255, to: 255, ayahs: 1, minutes: 5, mode: null, at: "2026-01-01T10:00:00Z" });
    expect(isStepDone(step("context", "c-255"), undefined, d)).toBe(true);
    expect(isStepDone(step("context", "c-96"), undefined, d)).toBe(false);
  });

  it("respects manual completion and reports the next step", () => {
    const d = emptyUserData();
    const p = path("basics");
    const progress = { id: "basics", completedSteps: ["set-goal", "listen-fatiha"], startedAt: "", lastStepId: null, updatedAt: "" };
    const r = pathProgress(p, progress, d);
    expect(r.done).toBe(2);
    expect(r.next?.id).toBe("read-fatiha");
    expect(r.minutesLeft).toBeLessThan(r.minutesTotal);
  });

  it("counts distinct review days", () => {
    const d = emptyUserData();
    for (const at of ["2026-01-01T08:00:00Z", "2026-01-01T09:00:00Z", "2026-01-03T08:00:00Z"])
      d.reviews.push({ id: at, passageId: "x", kind: "passage", rating: "good", at, prevInterval: 0, nextInterval: 1, nextDue: at });
    expect(reviewDays(d)).toBe(2);
  });
});
