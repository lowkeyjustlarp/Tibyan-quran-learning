"use client";
import Link from "next/link";
import { Suspense, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useUserData } from "@/lib/data/UserDataProvider";
import { useSurahList } from "@/lib/quran/hooks";
import { weeklyReport } from "@/lib/stats";
import { dayKey, formatDate, startOfWeek } from "@/lib/dates";
import { useT } from "@/lib/i18n";
import { useMessages } from "@/lib/useMessages";
import { reportMessages } from "@/messages/report";
import { dashboardMessages } from "@/messages/dashboard";
import { BarChart } from "@/components/charts";
import { Button, Card, EmptyState, PageHeader, SectionTitle, Spinner } from "@/components/ui";
import { Icon } from "@/components/icons";
import type { SessionType } from "@/lib/data/types";

const TYPES: SessionType[] = ["memorize", "review", "read", "understand", "vocab", "journal", "tutor"];

function Stat({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <Card className="p-4 md:p-5">
      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-ink-soft">{label}</p>
      <p className="mt-2 font-display text-3xl tabular-nums text-ink">{value}</p>
      {sub && <p className="mt-1 text-xs text-ink-soft">{sub}</p>}
    </Card>
  );
}

function Report() {
  const t = useMessages(reportMessages);
  const d = useMessages(dashboardMessages);
  const tt = useT();
  const params = useSearchParams();
  const router = useRouter();
  const { data } = useUserData();
  const { data: surahs } = useSurahList();
  const thisWeek = useMemo(() => startOfWeek(new Date()), []);
  const week = useMemo(() => {
    const q = params.get("week");
    const parsed = q && /^\d{4}-\d{2}-\d{2}$/.test(q) ? startOfWeek(new Date(`${q}T12:00:00`)) : thisWeek;
    return parsed > thisWeek ? thisWeek : parsed;
  }, [params, thisWeek]);
  const r = useMemo(() => weeklyReport(data, week), [data, week]);
  const isCurrent = dayKey(week) === dayKey(thisWeek);
  const go = (delta: number) => {
    const n = new Date(week);
    n.setDate(n.getDate() + delta * 7);
    router.replace(n >= thisWeek ? "/report" : `/report?week=${dayKey(n)}`, { scroll: false });
  };
  const name = (n: number) => surahs?.find((s) => s.number === n)?.transliteration ?? `${n}`;
  const range = `${formatDate(r.weekStart + "T12:00:00", t.lang, { day: "numeric", month: "short" })} – ${formatDate(r.weekEnd + "T12:00:00", t.lang, { day: "numeric", month: "short", year: "numeric" })}`;
  const diff = r.minutes - r.previous.minutes;
  const compare = Math.abs(diff) < 3 ? t("compareSame") : diff > 0 ? t("compareMore", { n: diff }) : t("compareLess", { n: -diff });
  const typeTotal = Math.max(1, ...TYPES.map((k) => r.byType[k] ?? 0));
  const ratingTotal = r.reviews || 1;

  return (
    <>
      <PageHeader
        eyebrow={t("eyebrow")}
        title={t("title")}
        description={t("description")}
        actions={
          <Button variant="secondary" size="sm" onClick={() => window.print()} className="print:hidden">
            <Icon.Download className="h-4 w-4" /> {t("print")}
          </Button>
        }
      />

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => go(-1)} aria-label={t("prevWeek")}>
            <Icon.ChevronLeft className="h-4 w-4" /> <span className="hidden sm:inline">{t("prevWeek")}</span>
          </Button>
          <p className="min-w-[11rem] text-center text-sm font-semibold text-ink" aria-live="polite">
            {isCurrent ? `${t("thisWeek")} · ` : ""}
            {range}
          </p>
          <Button variant="secondary" size="sm" onClick={() => go(1)} disabled={isCurrent} aria-label={t("nextWeek")}>
            <span className="hidden sm:inline">{t("nextWeek")}</span> <Icon.ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        <p className="text-sm text-ink-soft">{compare}</p>
      </div>
      <p className="mb-4 hidden text-sm font-semibold print:block">{range}</p>

      {r.sessions === 0 && r.reviews === 0 ? (
        <EmptyState title={t("empty")}>{t("emptyBody")}</EmptyState>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label={t("statMinutes")} value={t("min", { n: r.minutes })} sub={t("statMinutesSub", { n: r.sessions, d: r.activeDays })} />
            <Stat label={t("statMemorized")} value={r.newlyMemorized} sub={t("statMemorizedSub", { total: r.memorizedTotal })} />
            <Stat label={t("statReviews")} value={r.reviews} sub={t("statReviewsSub", { v: r.vocabReviews })} />
            <Stat label={t("statMistakes")} value={r.wordsMissed + r.ayahsFlagged} sub={t("statMistakesSub", { w: r.wordsMissed, a: r.ayahsFlagged })} />
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <Card aria-labelledby="rep-daily">
              <SectionTitle id="rep-daily" title={t("dailyTitle")} />
              <BarChart data={r.daily.map((x) => ({ label: formatDate(x.day + "T12:00:00", t.lang, { weekday: "short" }), value: x.minutes }))} label={t("dailyLabel")} unit={t("min", { n: "" }).trim()} highlightLast={false} />
            </Card>
            <Card aria-labelledby="rep-activity">
              <SectionTitle id="rep-activity" title={t("activityTitle")} />
              <ul className="space-y-2.5">
                {TYPES.filter((k) => r.byType[k]).map((k) => (
                  <li key={k}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span className="text-ink">{d(`session_${k}`)}</span>
                      <span className="tabular-nums text-ink-soft">{t("min", { n: r.byType[k] ?? 0 })}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-surface-2" aria-hidden>
                      <div className="h-full rounded-full bg-gradient-to-r from-gold-deep to-gold" style={{ width: `${((r.byType[k] ?? 0) / typeTotal) * 100}%` }} />
                    </div>
                  </li>
                ))}
                {!TYPES.some((k) => r.byType[k]) && <li className="text-sm text-ink-soft">{t("noActivity")}</li>}
              </ul>
            </Card>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <Card aria-labelledby="rep-ratings">
              <SectionTitle id="rep-ratings" title={t("ratingsTitle")} />
              {r.reviews === 0 ? (
                <p className="text-sm text-ink-soft">{t("noActivity")}</p>
              ) : (
                <div className="flex h-3 overflow-hidden rounded-full bg-surface-2" role="img" aria-label={(["difficult", "challenging", "good", "easy"] as const).map((k) => `${tt(`rating.${k}`)} ${r.ratings[k]}`).join(", ")}>
                  {(["difficult", "challenging", "good", "easy"] as const).map((k) => (
                    <div key={k} className={k === "difficult" ? "bg-danger/70" : k === "challenging" ? "bg-amber-500/70" : k === "good" ? "bg-emerald-600/70" : "bg-gold"} style={{ width: `${(r.ratings[k] / ratingTotal) * 100}%` }} />
                  ))}
                </div>
              )}
              <ul className="mt-3 grid grid-cols-2 gap-2 text-sm">
                {(["difficult", "challenging", "good", "easy"] as const).map((k) => (
                  <li key={k} className="flex justify-between rounded-lg bg-surface-2/60 px-3 py-1.5">
                    <span className="text-ink-soft">{tt(`rating.${k}`)}</span>
                    <span className="font-semibold tabular-nums text-ink">{r.ratings[k]}</span>
                  </li>
                ))}
              </ul>
            </Card>
            <Card aria-labelledby="rep-difficult">
              <SectionTitle id="rep-difficult" title={t("difficultTitle")} />
              {r.difficult.length === 0 ? (
                <p className="text-sm text-ink-soft">{t("difficultEmpty")}</p>
              ) : (
                <ul className="divide-y divide-line">
                  {r.difficult.map(({ passage: p, hardRatings, mistakes }) => (
                    <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">
                          {name(p.surah)} {p.from}–{p.to}
                        </p>
                        <p className="text-xs text-ink-soft">{t("difficultLine", { hard: hardRatings, mistakes })}</p>
                      </div>
                      <Link href={`/memorize?surah=${p.surah}&from=${p.from}&to=${p.to}&mode=ayah`} className="shrink-0 rounded-lg border border-line-strong px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-accent print:hidden">
                        {t("practise")}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      )}
    </>
  );
}

export default function ReportPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <Report />
    </Suspense>
  );
}
