"use client";
import { WeakPoints } from "@/components/progress/WeakPoints";
import Link from "next/link";
import { useMemo } from "react";
import { useUserData } from "@/lib/data/UserDataProvider";
import { useSurahList } from "@/lib/quran/hooks";
import { computeStats, goalMetricText, goalValue } from "@/lib/stats";
import { useT } from "@/lib/i18n";
import { useMessages } from "@/lib/useMessages";
import { progressMessages } from "@/messages/progress";
import { formatDate } from "@/lib/dates";
import { BarChart, Ring } from "@/components/charts";
import { Badge, Card, EmptyState, LinkButton, PageHeader, ProgressBar, SectionTitle } from "@/components/ui";
import type { Passage } from "@/lib/data/types";

export default function ProgressPage() {
  const { data, prefs } = useUserData();
  const m = useMessages(progressMessages);
  const t = useT();
  const { data: surahs } = useSurahList();
  const stats = useMemo(() => computeStats(data), [data]);
  const lang = prefs.uiLang;
  const name = (n: number) => surahs?.find((s) => s.number === n)?.transliteration ?? m("surahN", { n });
  const hasActivity = data.sessions.length > 0 || data.passages.length > 0 || data.vocab.length > 0;

  if (!hasActivity)
    return (
      <>
        <PageHeader eyebrow={m("eyebrow")} title={m("title")} description={m("emptyDesc")} />
        <EmptyState title={m("emptyTitle")} action={<LinkButton href="/memorize">{m("emptyCta")}</LinkButton>}>
          {m("emptyBody")}
        </EmptyState>
      </>
    );

  const tiles = [
    { label: m("tPracticed"), value: stats.ayahsPracticed, hint: m("hPracticed") },
    { label: m("tMemorised"), value: stats.memorizedAyahs, hint: m("hMemorised") },
    { label: m("tLearning"), value: stats.learningAyahs, hint: m("hLearning") },
    { label: m("tReviews"), value: stats.reviewsTotal, hint: m("hLast7", { n: stats.reviewsLast7 }) },
    { label: m("tWords"), value: `${stats.vocabLearned}/${stats.vocabTotal}`, hint: m("hWords") },
    { label: m("tMinutes"), value: stats.minutesTotal, hint: m("hLast7", { n: stats.minutesLast7 }) },
  ];

  const statusRows: { key: Passage["status"]; label: string; tone: "red" | "gold" | "blue" | "green" }[] = [
    { key: "difficult", label: t("status.difficult"), tone: "red" },
    { key: "learning", label: t("status.learning"), tone: "gold" },
    { key: "familiar", label: t("status.familiar"), tone: "blue" },
    { key: "mastered", label: t("status.mastered"), tone: "green" },
  ];

  const passageLink = (p: Passage) => `/memorize?surah=${p.surah}&from=${p.from}&to=${p.to}`;
  const srsLine = (p: Passage) => (p.srs ? m("srsLine", { i: p.srs.interval || 1, l: p.srs.lapses }) : t(`status.${p.status}`));

  return (
    <>
      <PageHeader eyebrow={m("eyebrow")} title={m("title")} description={m("desc")} />

      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        {tiles.map((tile) => (
          <li key={tile.label} className="rounded-2xl border border-line bg-surface p-4" title={tile.hint}>
            <p className="text-[11px] font-bold uppercase tracking-wider text-ink-soft">{tile.label}</p>
            <p className="mt-2 font-display text-3xl tabular-nums text-ink">{tile.value}</p>
            <p className="mt-1 text-[11px] leading-snug text-ink-soft">{tile.hint}</p>
          </li>
        ))}
      </ul>

      <div className="mt-6 grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2" aria-labelledby="daily-title">
          <SectionTitle title={m("dailyTitle")} id="daily-title" />
          <BarChart
            label={m("dailyChart")}
            unit={m("unitMinutes")}
            data={stats.daily.map((d) => ({ label: formatDate(`${d.day}T12:00:00`, lang, { weekday: "short" }), value: d.minutes }))}
          />
          <p className="mt-3 text-xs text-ink-soft">
            {m.tn("activeLine", stats.sessionsTotal, { a: stats.activeDaysLast30 })}
          </p>
        </Card>
        <Card aria-labelledby="completion-title">
          <SectionTitle title={m("completionTitle")} id="completion-title" />
          {stats.reviewCompletion === null ? (
            <p className="text-sm text-ink-soft">{m("completionNone")}</p>
          ) : (
            <div className="flex items-center gap-5">
              <Ring value={stats.reviewCompletion} label={m("completionRing")} />
              <p className="text-sm leading-relaxed text-ink-soft">
                {m("completionLine", { a: stats.reviewsLast7, b: stats.dueNow })}
              </p>
            </div>
          )}
          {stats.dueNow > 0 && (
            <LinkButton href="/revision" size="sm" variant="secondary" className="mt-4">
              {m("openRevision")}
            </LinkButton>
          )}
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card aria-labelledby="weekly-title">
          <SectionTitle title={m("weeklyTitle")} id="weekly-title" />
          <BarChart label={m("weeklyChart")} unit={m("unitMinutes")} data={stats.weekly.map((w) => ({ label: formatDate(`${w.weekStart}T12:00:00`, lang, { day: "numeric", month: "short" }), value: w.minutes }))} />
          <p className="mt-3 text-xs text-ink-soft">{m("weeklyNote", { n: stats.weekly.reduce((a, w) => a + w.ayahs, 0) })}</p>
        </Card>
        <Card aria-labelledby="retention-title">
          <SectionTitle title={m("retentionTitle")} id="retention-title" />
          <p className="mb-3 text-xs text-ink-soft">{m("retentionNote")}</p>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-start text-[11px] uppercase tracking-wider text-ink-soft">
                <th className="pb-2 font-bold">{m("weekOf")}</th>
                <th className="pb-2 font-bold">{m("reviews")}</th>
                <th className="pb-2 font-bold">{m("goodEasy")}</th>
              </tr>
            </thead>
            <tbody>
              {stats.retention.map((r) => (
                <tr key={r.weekStart} className="border-t border-line">
                  <td className="py-1.5 text-ink-soft">{formatDate(`${r.weekStart}T12:00:00`, lang, { day: "numeric", month: "short" })}</td>
                  <td className="py-1.5 tabular-nums">{r.count}</td>
                  <td className="py-1.5">
                    {r.goodShare === null ? (
                      <span className="text-ink-soft">—</span>
                    ) : (
                      <span className="flex items-center gap-2">
                        <ProgressBar value={r.goodShare} label={m("goodShareLabel", { week: formatDate(`${r.weekStart}T12:00:00`, lang, { day: "numeric", month: "short" }) })} className="max-w-[120px]" />
                        <span className="tabular-nums">{Math.round(r.goodShare * 100)}%</span>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <Card aria-labelledby="status-title">
          <SectionTitle title={m("statusTitle")} id="status-title" />
          <ul className="space-y-3">
            {statusRows.map((s) => (
              <li key={s.key} className="flex items-center gap-3">
                <Badge tone={s.tone} className="w-[78px] justify-center">
                  {s.label}
                </Badge>
                <ProgressBar value={stats.statusCounts[s.key]} max={Math.max(1, stats.passagesTotal)} label={m("statusPassages", { label: s.label })} />
                <span className="w-6 text-end text-sm tabular-nums">{stats.statusCounts[s.key]}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-ink-soft">{m.tn("passagesSaved", stats.passagesTotal)}</p>
        </Card>
        <PassageList title={m("strongTitle")} empty={m("strongEmpty")} items={stats.strong} name={name} link={passageLink} srsLine={srsLine} />
        <PassageList title={m("careTitle")} empty={m("careEmpty")} items={stats.difficult} name={name} link={passageLink} srsLine={srsLine} />
      </div>

      <div className="mt-5">
        <WeakPoints />
      </div>

      <Card className="mt-5" aria-labelledby="goals-title">
        <SectionTitle title={m("goalsTitle")} id="goals-title" action={<LinkButton href="/paths#goals-title" size="sm" variant="ghost">{m("manageGoals")}</LinkButton>} />
        {data.goals.length === 0 ? (
          <p className="text-sm text-ink-soft">{m("goalsEmpty")}</p>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {data.goals.map((g) => {
              const v = goalValue(g, stats, data);
              return (
                <li key={g.id}>
                  <div className="mb-1.5 flex justify-between gap-2 text-sm">
                    <span className="font-semibold text-ink">{g.title}</span>
                    <span className="tabular-nums text-ink-soft">
                      {v}/{g.target} {goalMetricText(g.metric, lang).unit}
                    </span>
                  </div>
                  <ProgressBar value={v} max={g.target} label={m("goalProgress", { title: g.title })} />
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}

function PassageList({ title, empty, items, name, link, srsLine }: { title: string; empty: string; items: Passage[]; name: (n: number) => string; link: (p: Passage) => string; srsLine: (p: Passage) => string }) {
  return (
    <Card>
      <SectionTitle title={title} />
      {items.length === 0 ? (
        <p className="text-sm text-ink-soft">{empty}</p>
      ) : (
        <ul className="divide-y divide-line">
          {items.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-2 py-2">
              <Link href={link(p)} className="text-sm font-medium text-ink hover:text-accent">
                {name(p.surah)} {p.from}–{p.to}
              </Link>
              <span className="text-xs text-ink-soft">
                {srsLine(p)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
