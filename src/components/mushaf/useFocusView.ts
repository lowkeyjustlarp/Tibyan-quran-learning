"use client";
import { useEffect, useRef } from "react";

/** Full-screen reading: Escape leaves, the page behind stays still, and the screen stays awake while reading. */
export function useFocusView(on: boolean, leave: () => void) {
  const exit = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!on) return;
    const before = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    exit.current?.focus();

    let lock: WakeLockSentinel | null = null;
    let done = false;
    const keepAwake = async () => {
      if (document.visibilityState !== "visible" || !navigator.wakeLock) return;
      try {
        lock = await navigator.wakeLock.request("screen");
        if (done) await lock.release();
      } catch {
        // Battery saver may refuse; reading works without it.
      }
    };
    void keepAwake();

    const onKey = (e: KeyboardEvent) => {
      // An open dialog handles its own Escape; listening first sees it before it closes.
      if (e.key === "Escape" && !document.querySelector('[role="dialog"]')) leave();
    };
    window.addEventListener("keydown", onKey, true);
    document.addEventListener("visibilitychange", keepAwake);
    return () => {
      done = true;
      window.removeEventListener("keydown", onKey, true);
      document.removeEventListener("visibilitychange", keepAwake);
      document.body.style.overflow = overflow;
      lock?.release().catch(() => {});
      before?.focus();
    };
  }, [on, leave]);
  return exit;
}
