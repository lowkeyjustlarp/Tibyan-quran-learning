"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useToast } from "@/components/Toast";
import { showReminderNotification } from "@/components/reminders/notifications";
import { isSelfTracked, mark, settle } from "@/lib/pomodoro";
import { uid } from "@/lib/data/types";
import { useMessages } from "@/lib/useMessages";
import { pomodoroMessages } from "@/messages/pomodoro";
import { updatePomodoro, useCreditFocus } from "./usePomodoro";

/** Two soft sine tones. Silently does nothing when the browser blocks sound. */
function chime() {
  try {
    const ctx = new AudioContext();
    [523.25, 783.99].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const at = ctx.currentTime + i * 0.35;
      osc.frequency.value = f;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.18, at + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 1.4);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 1.5);
    });
    setTimeout(() => void ctx.close(), 2500);
  } catch {}
}

/** Keeps the focus timer going on every page. Mount once inside the app shell. */
export function PomodoroRunner() {
  const path = usePathname();
  const toast = useToast();
  const credit = useCreditFocus();
  const t = useMessages(pomodoroMessages);
  const [focusTitle, focusBody, breakTitle, breakBody] = [t("doneFocus"), t("doneFocusBody"), t("doneBreak"), t("doneBreakBody")];

  useEffect(() => {
    const tracked = isSelfTracked(path);
    const tick = () => {
      const { finished, sound } = updatePomodoro((s, now) => {
        const r = settle(s, now, tracked, uid());
        return { state: r.state, result: { finished: r.finished, sound: s.settings.sound } };
      });
      if (!finished) return;
      credit(finished.credit);
      const focus = finished.phase === "focus";
      const [title, body] = focus ? [focusTitle, focusBody] : [breakTitle, breakBody];
      if (sound) chime();
      toast(`${title}. ${body}`, "success");
      if (document.visibilityState === "hidden") void showReminderNotification({ title, body, url: "/focus", tag: "tibyan-pomodoro" });
    };
    const leave = () => updatePomodoro((s, now) => ({ state: mark(s, now, tracked), result: null }));
    const id = setInterval(tick, 1000);
    window.addEventListener("pagehide", leave);
    return () => {
      clearInterval(id);
      window.removeEventListener("pagehide", leave);
      leave();
    };
  }, [path, toast, credit, focusTitle, focusBody, breakTitle, breakBody]);
  return null;
}
