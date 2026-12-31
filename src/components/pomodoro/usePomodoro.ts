"use client";
import { useCallback, useMemo, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { readKey, useStoredValue, writeKey } from "@/components/reminders/notifications";
import { useUserData } from "@/lib/data/UserDataProvider";
import { uid } from "@/lib/data/types";
import { cleanSettings, isSelfTracked, parseState, pause, resume, start, stop, type FocusCredit, type Phase, type PomodoroSettings, type PomodoroState } from "@/lib/pomodoro";

const KEY = "tibyan.pomodoro.v1";

function subscribeSecond(cb: () => void) {
  const id = setInterval(cb, 1000);
  document.addEventListener("visibilitychange", cb);
  return () => {
    clearInterval(id);
    document.removeEventListener("visibilitychange", cb);
  };
}
/** Current time to the second; 0 during server render. */
const useNow = () => useSyncExternalStore(subscribeSecond, () => Math.floor(Date.now() / 1000) * 1000, () => 0);

/** Always works on what is stored right now, so several open tabs stay consistent. */
export function updatePomodoro<T>(fn: (s: PomodoroState, now: number) => { state: PomodoroState; result: T }): T {
  const now = Date.now();
  const before = parseState(readKey(KEY), now);
  const { state, result } = fn(before, now);
  if (state !== before) writeKey(KEY, JSON.stringify(state));
  return result;
}

/** Saves focus time as a study session. The fixed id keeps a round from being saved twice. */
export function useCreditFocus() {
  const { put } = useUserData();
  return useCallback(
    (c: FocusCredit | null) => {
      if (c) put("sessions", { id: c.id, type: c.type, surah: null, from: null, to: null, ayahs: 0, minutes: c.minutes, mode: "pomodoro", at: c.at }).catch(() => {});
    },
    [put],
  );
}

export function usePomodoro() {
  const raw = useStoredValue(KEY);
  const now = useNow();
  const path = usePathname();
  const credit = useCreditFocus();
  const state = useMemo(() => parseState(raw, now), [raw, now]);
  const actions = useMemo(() => {
    const tracked = isSelfTracked(path);
    const apply = (fn: (s: PomodoroState, now: number) => PomodoroState) => updatePomodoro((s, n) => ({ state: fn(s, n), result: null }));
    return {
      start: (phase: Phase = "focus") => apply((s, n) => start(s, phase, n, uid())),
      pause: () => apply((s, n) => pause(s, n, tracked)),
      resume: () => apply((s, n) => resume(s, n)),
      stop: () =>
        credit(
          updatePomodoro((s, n) => {
            const r = stop(s, n, tracked);
            return { state: r.state, result: r.credit };
          }),
        ),
      configure: (p: Partial<PomodoroSettings>) => apply((s) => {
          const settings = cleanSettings({ ...s.settings, ...p });
          // The study type also applies to the round in progress; lengths apply from the next one.
          return { ...s, settings, run: s.run && p.target ? { ...s.run, target: settings.target } : s.run };
        }),
    };
  }, [path, credit]);
  return { state, now, ...actions };
}
