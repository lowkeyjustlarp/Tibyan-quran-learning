"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/icons";
import { cx } from "@/lib/cx";
import { formatClock, remainingMs } from "@/lib/pomodoro";
import { useMessages } from "@/lib/useMessages";
import { pomodoroMessages } from "@/messages/pomodoro";
import { usePomodoro } from "./usePomodoro";

/** Small running clock shown on other pages while the timer is active. */
export function PomodoroChip({ className }: { className?: string }) {
  const { state, now } = usePomodoro();
  const t = useMessages(pomodoroMessages);
  const path = usePathname();
  const run = state.run;
  if (!run || path === "/focus") return null;
  return (
    <Link href="/focus" aria-label={t("openTimer")} title={t(`phase_${run.phase}`)} className={cx("inline-flex h-8 items-center gap-1.5 rounded-full border border-accent/40 bg-accent-soft px-2.5 text-xs font-bold tabular-nums text-accent", className)}>
      {run.since === null ? <Icon.Pause className="h-3.5 w-3.5" /> : <Icon.Timer className="h-3.5 w-3.5" />}
      <span dir="ltr">{formatClock(remainingMs(run, now))}</span>
    </Link>
  );
}
