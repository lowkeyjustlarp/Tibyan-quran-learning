"use client";
import { useEffect, useState } from "react";
import { usePomodoro } from "@/components/pomodoro/usePomodoro";
import { requestNotificationPermission, useNotificationPermission } from "@/components/reminders/notifications";
import { Button, Card, Field, Input, LinkButton, PageHeader, SectionTitle, Segmented, StarIcon } from "@/components/ui";
import { Switch } from "@/components/controls";
import { Icon } from "@/components/icons";
import { formatClock, LIMITS, phaseMinutes, remainingMs, TARGETS, type FocusTarget } from "@/lib/pomodoro";
import { useT } from "@/lib/i18n";
import { useMessages } from "@/lib/useMessages";
import { dashboardMessages } from "@/messages/dashboard";
import { pomodoroMessages } from "@/messages/pomodoro";

const PAGES = { read: ["/quran", "nav.quran"], memorize: ["/memorize", "nav.memorize"], review: ["/revision", "nav.revision"] } as const satisfies Record<FocusTarget, readonly [string, string]>;
const R = 132;
const LENGTH = 2 * Math.PI * R;

/** Keeps the screen on while a phase runs, where the browser supports it. */
function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const acquire = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (cancelled) void next.release();
        else lock = next;
      } catch {
        /* low battery or not allowed */
      }
    };
    void acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", acquire);
      void lock?.release();
    };
  }, [active]);
}

function LengthField({ id, label, value, limits, hint, onSave }: { id: string; label: string; value: number; limits: readonly [number, number]; hint: string; onSave: (n: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const valid = (s: string) => /^\d+$/.test(s) && Number(s) >= limits[0] && Number(s) <= limits[1];
  return (
    <Field label={label} htmlFor={id} error={draft !== null && !valid(draft) ? hint : null}>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={limits[0]}
        max={limits[1]}
        value={draft ?? value}
        onChange={(e) => {
          setDraft(e.target.value);
          if (valid(e.target.value)) onSave(Number(e.target.value));
        }}
        onBlur={() => setDraft(null)}
      />
    </Field>
  );
}

export default function FocusPage() {
  const { state, now, start, pause, resume, stop, configure } = usePomodoro();
  const t = useMessages(pomodoroMessages);
  const d = useMessages(dashboardMessages);
  const tt = useT();
  const permission = useNotificationPermission();
  const { settings, run, done } = state;
  const running = !!run && run.since !== null;
  useWakeLock(running);

  const phase = run?.phase ?? "focus";
  const left = run ? remainingMs(run, now) : phaseMinutes(settings, "focus") * 60_000;
  const fraction = run ? left / run.durationMs : 1;
  const target = run?.target ?? settings.target;
  const [href, navKey] = PAGES[target];
  // During a break the round just finished is still the current one.
  const position = phase === "focus" ? done % settings.rounds : (done - 1 + settings.rounds) % settings.rounds;
  const completed = phase === "focus" ? position : position + 1;

  return (
    <>
      <PageHeader title={t("title")} description={t("desc")} />
      <div className="grid items-start gap-6 lg:grid-cols-[1.35fr_1fr]">
        <section aria-label={t("title")} className="relative overflow-hidden rounded-3xl bg-forest-950 px-5 py-9 text-center text-ivory md:py-12">
          <div className="pattern-girih pointer-events-none absolute inset-0 opacity-[0.1]" aria-hidden />
          <div className="relative">
            <div className="relative mx-auto aspect-square w-full max-w-[300px]">
              <svg viewBox="0 0 300 300" className="h-full w-full -rotate-90" fill="none" aria-hidden>
                <circle cx="150" cy="150" r={R} stroke="currentColor" strokeOpacity="0.14" strokeWidth="6" />
                <circle cx="150" cy="150" r={R} className={phase === "focus" ? "text-gold" : "text-emerald-300"} stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeDasharray={LENGTH} strokeDashoffset={LENGTH * (1 - fraction)} />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <StarIcon className="mb-2 h-6 w-6 text-gold" />
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-gold">{t(`phase_${phase}`)}</p>
                <p role="timer" dir="ltr" className="my-1 font-display text-6xl font-light tabular-nums">
                  {formatClock(left)}
                </p>
                <p className="text-xs text-ivory/70">{run ? t("round", { i: position + 1, n: settings.rounds }) : t("ready")}</p>
              </div>
            </div>
            <div className="mt-5 flex justify-center gap-2" aria-hidden>
              {Array.from({ length: settings.rounds }, (_, i) => (
                <span key={i} className={i < completed ? "h-2 w-2 rounded-full bg-gold" : "h-2 w-2 rounded-full border border-ivory/40"} />
              ))}
            </div>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {!run ? (
                <Button variant="gold" size="lg" onClick={() => start("focus")}>
                  <Icon.Play className="h-4 w-4" /> {t("start")}
                </Button>
              ) : (
                <>
                  <Button variant="gold" size="lg" onClick={running ? pause : resume}>
                    {running ? <Icon.Pause className="h-4 w-4" /> : <Icon.Play className="h-4 w-4" />} {t(running ? "pause" : "resume")}
                  </Button>
                  <button type="button" onClick={stop} className="h-12 rounded-lg border border-ivory/30 px-5 text-sm font-semibold text-ivory transition hover:border-gold hover:text-gold">
                    {t(phase === "focus" ? "stop" : "skip")}
                  </button>
                </>
              )}
            </div>
            <p className="mt-5 text-sm text-ivory/70">{t.tn("today", done)}</p>
          </div>
        </section>

        <div className="space-y-6">
          <Card>
            <SectionTitle title={t("studying")} />
            <Segmented value={target} label={t("studying")} onChange={(v) => configure({ target: v })} options={TARGETS.map((v) => ({ value: v, label: d(`session_${v}`) }))} />
            <div className="mt-4">
              <LinkButton href={href} variant="secondary" size="sm">
                {t("open", { page: tt(navKey) })} <Icon.Arrow className="h-4 w-4" />
              </LinkButton>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-ink-soft">{t("countNote")}</p>
          </Card>
          <Card>
            <SectionTitle title={t("lengths")} />
            <div className="grid gap-4 sm:grid-cols-2">
              {(["focus", "short", "long", "rounds"] as const).map((k) => (
                <LengthField key={k} id={`pomodoro-${k}`} label={t(k === "rounds" ? "rounds" : `${k}Len`)} value={settings[k]} limits={LIMITS[k]} hint={t("range", { min: LIMITS[k][0], max: LIMITS[k][1] })} onSave={(n) => configure({ [k]: n })} />
              ))}
            </div>
            <div className="mt-5">
              <Switch checked={settings.sound} onChange={(v) => configure({ sound: v })} label={t("sound")} />
            </div>
            <p className="mt-4 text-xs leading-relaxed text-ink-soft">{t("limitNote")}</p>
            {permission === "default" && (
              <Button variant="secondary" size="sm" className="mt-3" onClick={() => void requestNotificationPermission()}>
                {t("allow")}
              </Button>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
