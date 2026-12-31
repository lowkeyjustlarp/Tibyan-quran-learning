import { describe, expect, it } from "vitest";
import { cleanSettings, formatClock, isSelfTracked, mark, parseState, pause, remainingMs, resume, settle, start, stop, type PomodoroState } from "@/lib/pomodoro";

const T0 = new Date(2026, 11, 31, 10, 0).getTime();
const min = (n: number) => n * 60_000;
const fresh = (): PomodoroState => parseState(null, T0);

describe("pomodoro", () => {
  it("runs focus, then starts the break by itself, then waits", () => {
    let s = start(fresh(), "focus", T0, "a");
    expect(settle(s, T0 + min(24), false, "b").finished).toBeNull();
    const r = settle(s, T0 + min(25), false, "b");
    expect(r.finished).toEqual({ phase: "focus", credit: { id: "pomodoro-a", type: "read", minutes: 25, at: new Date(T0 + min(25)).toISOString() } });
    s = r.state;
    expect([s.done, s.run?.phase, s.run?.durationMs]).toEqual([1, "short", min(5)]);
    const b = settle(s, T0 + min(30), false, "c");
    expect(b.finished).toEqual({ phase: "short", credit: null });
    expect(b.state.run).toBeNull();
  });
  it("gives a long break after the configured rounds", () => {
    const s = start({ ...fresh(), done: 3 }, "focus", T0, "a");
    expect(settle(s, T0 + min(25), false, "b").state.run?.phase).toBe("long");
  });
  it("does not count time that a study page records itself", () => {
    let s = start(fresh(), "focus", T0, "a");
    s = mark(s, T0 + min(5), false); // 5 min on the timer page
    s = mark(s, T0 + min(20), true); // 15 min in the memorisation studio
    expect(settle(s, T0 + min(25), false, "b").finished?.credit?.minutes).toBe(10);
  });
  it("credits nothing when the whole round was on study pages", () => {
    const r = settle(start(fresh(), "focus", T0, "a"), T0 + min(25), true, "b");
    expect(r.finished).toEqual({ phase: "focus", credit: null });
    expect(r.state.done).toBe(1);
  });
  it("excludes paused time", () => {
    let s = pause(start(fresh(), "focus", T0, "a"), T0 + min(10), false);
    expect(remainingMs(s.run!, T0 + min(60))).toBe(min(15));
    s = resume(s, T0 + min(60));
    expect(settle(s, T0 + min(74), false, "b").finished).toBeNull();
    expect(settle(s, T0 + min(75), false, "b").finished?.credit?.minutes).toBe(25);
  });
  it("never credits more than the round length when noticed late, and drops stale rounds", () => {
    const s = start(fresh(), "focus", T0, "a");
    expect(settle(s, T0 + min(50), false, "b").finished?.credit?.minutes).toBe(25);
    const stale = settle(s, T0 + min(120), false, "b");
    expect([stale.finished, stale.state.run, stale.state.done]).toEqual([null, null, 0]);
  });
  it("keeps time already spent when ended early, without counting a round", () => {
    const r = stop(start(fresh(), "focus", T0, "a"), T0 + min(12), false);
    expect([r.credit?.minutes, r.state.run, r.state.done]).toEqual([12, null, 0]);
    expect(stop(start(fresh(), "short", T0, "a"), T0 + min(3), false).credit).toBeNull();
  });
  it("resets the daily count and survives malformed storage", () => {
    const saved = JSON.stringify({ ...fresh(), done: 4 });
    expect(parseState(saved, T0).done).toBe(4);
    expect(parseState(saved, T0 + min(60 * 24)).done).toBe(0);
    expect(parseState("{bad", T0)).toEqual(fresh());
    expect(parseState('{"run":{"phase":"focus"},"settings":{"focus":9999,"target":"x"}}', T0)).toMatchObject({ run: null, settings: { focus: 90, target: "read" } });
    expect(cleanSettings({ rounds: 0 }).rounds).toBe(2);
  });
  it("knows which pages record their own time", () => {
    expect(["/quran/2", "/memorize", "/revision"].every(isSelfTracked)).toBe(true);
    expect(["/quran", "/focus", "/dashboard"].some(isSelfTracked)).toBe(false);
  });
  it("formats the clock", () => {
    expect([formatClock(min(25)), formatClock(59_001), formatClock(-5)]).toEqual(["25:00", "01:00", "00:00"]);
  });
});
