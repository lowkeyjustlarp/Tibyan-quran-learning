import { dayKey } from "@/lib/dates";
import type { SessionType } from "@/lib/data/types";

/** Focus timer logic. Pure and timestamp-based, so it survives reloads and throttled background tabs. */

export type FocusTarget = Extract<SessionType, "read" | "memorize" | "review">;
export type Phase = "focus" | "short" | "long";

export interface PomodoroSettings {
  focus: number; // minutes
  short: number;
  long: number;
  /** Focus rounds before a long break. */
  rounds: number;
  sound: boolean;
  target: FocusTarget;
}

export interface PomodoroRun {
  id: string;
  phase: Phase;
  target: FocusTarget;
  durationMs: number;
  /** Time left when `since` was set (or while paused). */
  leftMs: number;
  /** When the clock last (re)started; null while paused. */
  since: number | null;
  /** Focus time spent where no page records study time itself (e.g. reading a printed mushaf). */
  untrackedMs: number;
  /** Clock position up to which `untrackedMs` has been counted. */
  markedAt: number;
}

export interface PomodoroState {
  settings: PomodoroSettings;
  run: PomodoroRun | null;
  /** Completed focus rounds on `day`. */
  day: string;
  done: number;
}

export interface FocusCredit {
  id: string;
  type: FocusTarget;
  minutes: number;
  at: string;
}

export const LIMITS = { focus: [5, 90], short: [1, 30], long: [5, 60], rounds: [2, 8] } as const;
export const DEFAULT_SETTINGS: PomodoroSettings = { focus: 25, short: 5, long: 15, rounds: 4, sound: true, target: "read" };
export const TARGETS: FocusTarget[] = ["read", "memorize", "review"];

const MIN = 60_000;
/** A round noticed this long after it ended (app closed) is discarded: we cannot know it was studied. */
const STALE_MS = 60 * MIN;

/** Pages that record their own study time; the timer must not count it again. */
export const isSelfTracked = (path: string) => /^\/(quran\/\d+|mushaf|connect|memorize|revision|vocabulary|understand|tutor|journal)(\/|$)/.test(path);

const clamp = (v: unknown, [min, max]: readonly [number, number], fallback: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback);

export function cleanSettings(s: Partial<PomodoroSettings> | null | undefined): PomodoroSettings {
  const d = DEFAULT_SETTINGS;
  return {
    focus: clamp(s?.focus, LIMITS.focus, d.focus),
    short: clamp(s?.short, LIMITS.short, d.short),
    long: clamp(s?.long, LIMITS.long, d.long),
    rounds: clamp(s?.rounds, LIMITS.rounds, d.rounds),
    sound: typeof s?.sound === "boolean" ? s.sound : d.sound,
    target: TARGETS.includes(s?.target as FocusTarget) ? (s!.target as FocusTarget) : d.target,
  };
}

function validRun(r: PomodoroRun | null | undefined): r is PomodoroRun {
  return (
    !!r &&
    typeof r.id === "string" &&
    ["focus", "short", "long"].includes(r.phase) &&
    TARGETS.includes(r.target) &&
    [r.durationMs, r.leftMs, r.untrackedMs, r.markedAt].every(Number.isFinite) &&
    (r.since === null || Number.isFinite(r.since))
  );
}

/** Reads saved state, ignoring anything malformed. */
export function parseState(raw: string | null, now: number): PomodoroState {
  let v: Partial<PomodoroState> | null = null;
  try {
    v = raw ? (JSON.parse(raw) as Partial<PomodoroState>) : null;
  } catch {
    /* start fresh */
  }
  const today = dayKey(new Date(now));
  return {
    settings: cleanSettings(v?.settings),
    run: validRun(v?.run) ? v.run : null,
    day: today,
    done: v?.day === today && Number.isInteger(v.done) && v.done! > 0 ? v.done! : 0,
  };
}

export const phaseMinutes = (s: PomodoroSettings, phase: Phase) => s[phase];

export function remainingMs(run: PomodoroRun, now: number): number {
  return Math.max(0, run.since === null ? run.leftMs : run.leftMs - (now - run.since));
}

export function start(state: PomodoroState, phase: Phase, now: number, id: string): PomodoroState {
  const durationMs = phaseMinutes(state.settings, phase) * MIN;
  return { ...state, run: { id, phase, target: state.settings.target, durationMs, leftMs: durationMs, since: now, untrackedMs: 0, markedAt: now } };
}

/** Attributes the time since the last mark to the page the learner was on. Call before leaving a page. */
export function mark(state: PomodoroState, now: number, tracked: boolean): PomodoroState {
  const run = state.run;
  if (!run || run.since === null) return state;
  const until = Math.max(run.markedAt, Math.min(now, run.since + run.leftMs));
  const add = tracked || run.phase !== "focus" ? 0 : until - run.markedAt;
  return { ...state, run: { ...run, untrackedMs: Math.min(run.durationMs, run.untrackedMs + add), markedAt: until } };
}

export function pause(state: PomodoroState, now: number, tracked: boolean): PomodoroState {
  const marked = mark(state, now, tracked);
  const run = marked.run;
  if (!run || run.since === null) return marked;
  return { ...marked, run: { ...run, leftMs: remainingMs(run, now), since: null } };
}

export function resume(state: PomodoroState, now: number): PomodoroState {
  const run = state.run;
  return run && run.since === null ? { ...state, run: { ...run, since: now, markedAt: now } } : state;
}

function credit(run: PomodoroRun, at: number): FocusCredit | null {
  const minutes = Math.round(run.untrackedMs / MIN);
  return run.phase === "focus" && minutes > 0 ? { id: `pomodoro-${run.id}`, type: run.target, minutes, at: new Date(at).toISOString() } : null;
}

/** Ends the current phase early. Focus time already spent is kept, but the round does not count. */
export function stop(state: PomodoroState, now: number, tracked: boolean): { state: PomodoroState; credit: FocusCredit | null } {
  const { run, ...rest } = mark(state, now, tracked);
  return { state: { ...rest, run: null }, credit: run ? credit(run, now) : null };
}

export type Finished = { phase: Phase; credit: FocusCredit | null };

/** Moves on when the current phase has run out: focus → break starts by itself; break → waits for the learner. */
export function settle(state: PomodoroState, now: number, tracked: boolean, nextId: string): { state: PomodoroState; finished: Finished | null } {
  const run = state.run;
  if (!run || run.since === null || remainingMs(run, now) > 0) return { state, finished: null };
  const endedAt = run.since + run.leftMs;
  if (now - endedAt > STALE_MS) return { state: { ...state, run: null }, finished: null };
  const marked = mark(state, now, tracked);
  if (run.phase !== "focus") return { state: { ...marked, run: null }, finished: { phase: run.phase, credit: null } };
  const done = state.done + 1;
  const next = start({ ...marked, done }, done % state.settings.rounds === 0 ? "long" : "short", now, nextId);
  return { state: next, finished: { phase: "focus", credit: credit(marked.run!, endedAt) } };
}

export function formatClock(ms: number): string {
  const s = Math.ceil(Math.max(0, ms) / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}
