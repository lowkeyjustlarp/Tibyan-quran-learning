"use client";
import { useState } from "react";
import { Button, Card, ProgressBar, SectionTitle, Select, cx } from "@/components/ui";
import { useUserData } from "@/lib/data/UserDataProvider";
import { formatDate } from "@/lib/dates";
import { useT } from "@/lib/i18n";
import { KHATAM_DAYS, juzProgress, khatamStats, newKhatam } from "@/lib/khatam";
import { juzOfPage, pageOfJuz } from "@/lib/quran/mushaf";
import { useMessages } from "@/lib/useMessages";
import { mushafMsgs } from "@/messages/mushaf";

/** Progress through the whole Quran, and a map of the 30 juz to jump around with. */
export function KhatamPanel({ current, onOpen }: { current: number; onOpen: (page: number) => void }) {
  const m = useMessages(mushafMsgs);
  const t = useT();
  const { prefs, updatePrefs } = useUserData();
  const [days, setDays] = useState(30);
  const [asking, setAsking] = useState(false);
  const k = prefs.khatam;
  const stats = k && khatamStats(k);
  const save = (khatam: typeof k) => {
    setAsking(false);
    updatePrefs({ khatam }).catch(() => {});
  };
  const daysSelect = (value: number, onChange: (n: number) => void) => (
    <div className="w-[220px]">
      <Select aria-label={m("khatam")} value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {KHATAM_DAYS.map((d) => (
          <option key={d} value={d}>
            {m.tn("days", d)}
          </option>
        ))}
      </Select>
    </div>
  );

  return (
    <Card className="mt-8" aria-labelledby="khatam-title">
      <SectionTitle id="khatam-title" title={m("khatam")} />
      {!k || !stats ? (
        <>
          <p className="mb-4 text-sm text-ink-soft">{m("khatamDesc")}</p>
          <div className="flex flex-wrap items-center gap-3">
            {daysSelect(days, setDays)}
            <Button onClick={() => save(newKhatam(days))}>{m("start")}</Button>
          </div>
        </>
      ) : (
        <>
          {stats.complete ? (
            <p className="mb-3 font-display text-xl text-ink">{m("done")}</p>
          ) : (
            <p className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink">
              <span className="font-semibold">{m("progress", { n: stats.done })}</span>
              <span>{m("today", { done: stats.today, target: stats.target })}</span>
              <span className="text-ink-soft">{m("ends", { date: formatDate(stats.end.toISOString(), m.lang) })}</span>
            </p>
          )}
          <ProgressBar value={stats.done} max={604} label={m("progress", { n: stats.done })} className="mb-4" />
          {asking ? (
            <div className="flex flex-wrap items-center gap-2">
              <p className="w-full text-sm text-ink">{m("resetAsk")}</p>
              <Button size="sm" onClick={() => save(newKhatam(k.days, k.finished + (stats.complete ? 1 : 0)))}>
                {m("reset")}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setAsking(false)}>
                {t("common.cancel")}
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              {!stats.complete && stats.nextPage !== current && (
                <Button size="sm" onClick={() => onOpen(stats.nextPage)}>
                  {m("resume", { n: stats.nextPage })}
                </Button>
              )}
              {!stats.complete && daysSelect(k.days, (d) => save({ ...k, days: d }))}
              <Button size="sm" variant="secondary" onClick={() => setAsking(true)}>
                {m("reset")}
              </Button>
              {k.finished > 0 && <span className="text-xs text-ink-soft">{m.tn("times", k.finished)}</span>}
            </div>
          )}
        </>
      )}

      <h3 className="mb-3 mt-7 text-sm font-semibold text-ink">{m("allJuz")}</h3>
      <ol className="grid grid-cols-6 gap-2 sm:grid-cols-10">
        {Array.from({ length: 30 }, (_, i) => {
          const p = juzProgress(k, i + 1);
          return (
            <li key={i}>
              <button
                type="button"
                onClick={() => {
                  onOpen(pageOfJuz(i + 1));
                  document.querySelector(".mushaf-book")?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
                aria-label={m("juzCell", { n: i + 1, ...p })}
                aria-current={juzOfPage(current) === i + 1 || undefined}
                className={cx("relative flex h-11 w-full items-center justify-center overflow-hidden rounded-lg border text-sm font-semibold tabular-nums text-ink transition hover:border-accent", juzOfPage(current) === i + 1 ? "border-accent" : "border-line")}
              >
                <span className="absolute inset-x-0 bottom-0 bg-accent/30 transition-[height] duration-500" style={{ height: `${(p.done / p.total) * 100}%` }} aria-hidden />
                <span className="relative">{i + 1}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
