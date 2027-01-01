"use client";
import { quickMessages } from "@/messages/quick";
import { quickReviewSet, reviewMinutes } from "@/lib/srs";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useUserData } from "@/lib/data/UserDataProvider";
import { useSurahList } from "@/lib/quran/hooks";
import { useT } from "@/lib/i18n";
import { generateDailyPlan, type PlanItem } from "@/lib/plan";
import { computeStats, goalMetricText, goalValue } from "@/lib/stats";
import { useMessages } from "@/lib/useMessages";
import { dashboardMessages } from "@/messages/dashboard";
import { mushafMsgs } from "@/messages/mushaf";
import { khatamStats } from "@/lib/khatam";
import { revisionQueue } from "@/lib/srs";
import { dayKey, formatDate, relativeDay } from "@/lib/dates";
import { BarChart, Ring } from "@/components/charts";
import { Badge, Card, EmptyState, LinkButton, ProgressBar, SectionTitle, Select, cx } from "@/components/ui";
import { Icon } from "@/components/icons";
import type { SessionType } from "@/lib/data/types";

const KIND_SESSION: Record<PlanItem["kind"], SessionType[]> = {
  review: ["review"],
  memorize: ["memorize"],
  vocab: ["vocab"],
  understand: ["understand"],
  reflect: ["journal"],
  read: ["read", "memorize", "understand"],
};


function greetingKey(): "greet.morning" | "greet.afternoon" | "greet.evening" {
  const h = new Date().getHours();
  return h < 12 ? "greet.morning" : h < 18 ? "greet.afternoon" : "greet.evening";
}

export default function Dashboard() {
  const t = useT();
  const m = useMessages(dashboardMessages);
  const mushaf = useMessages(mushafMsgs);
  const qm = useMessages(quickMessages);
  const sessionLabel = (type: SessionType) => m(`session_${type}`);
  const { status } = useAuth();
  const { prefs, data, updatePrefs } = useUserData();
  const { data: surahs } = useSurahList();
  const [openWhy, setOpenWhy] = useState<string | null>(null);
  const now = useMemo(() => new Date(), []);
  const plan = useMemo(() => generateDailyPlan(prefs, data, surahs, now, t.lang), [prefs, data, surahs, now, t.lang]);
  const stats = useMemo(() => computeStats(data, now), [data, now]);
  const queue = useMemo(() => revisionQueue(data.passages, now, data.mistakes), [data.passages, data.mistakes, now]);
  const name = (n: number) => surahs?.find((s) => s.number === n)?.transliteration ?? m("surahN", { n });

  const today = dayKey(now);
  const todaysTypes = new Set(data.sessions.filter((s) => dayKey(s.at) === today).map((s) => s.type));
  const isDone = (i: PlanItem) => KIND_SESSION[i.kind].some((k) => todaysTypes.has(k));
  const doneMinutes = plan.items.filter(isDone).reduce((a, i) => a + i.minutes, 0);

  const dismiss = (id: string) => {
    const ids = prefs.planDismissed.date === today ? prefs.planDismissed.ids : [];
    updatePrefs({ planDismissed: { date: today, ids: [...ids, id] } }).catch(() => {});
  };
  const restore = () => updatePrefs({ planDismissed: { date: today, ids: [] } }).catch(() => {});
  const dismissedCount = prefs.planDismissed.date === today ? prefs.planDismissed.ids.length : 0;

  const khatam = prefs.khatam && khatamStats(prefs.khatam, now);
  const resume = [...data.passages].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).find((p) => p.status !== "mastered");
  const quick = useMemo(() => quickReviewSet(data.passages, data.mistakes, now, 5), [data.passages, data.mistakes, now]);
  const quickMinutes = quick.reduce((a, x) => a + reviewMinutes(x.passage), 0);
  const nextItem = plan.items.find((i) => !isDone(i));
  const continueTitle = resume ? `${name(resume.surah)} ${resume.from}–${resume.to}` : (nextItem?.title ?? t("nav.quran"));
  const continueDetail = resume ? qm("resumeAt", { n: resume.resumeAyah }) : nextItem ? qm("nextInPlan") : "";
  const continueHref = resume ? `/memorize?surah=${resume.surah}&from=${resume.from}&to=${resume.to}&mode=${resume.lastMode}` : plan.items.find((i) => !isDone(i))?.href ?? "/quran";
  const recent = [...data.sessions].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6);
  const bookmarks = [...data.bookmarks].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
  const upcoming = data.passages.filter((p) => p.srs && !queue.includes(p)).sort((a, b) => a.srs!.due.localeCompare(b.srs!.due)).slice(0, 3);

  const suggestions = useMemo(() => {
    const out: { title: string; why: string; href: string }[] = [];
    if (stats.difficult.length) {
      const p = stats.difficult[0];
      out.push({ title: m("sugStrengthenTitle", { name: name(p.surah), range: `${p.from}–${p.to}` }), why: m("sugStrengthenWhy"), href: `/memorize?surah=${p.surah}&from=${p.from}&to=${p.to}&mode=ayah` });
    }
    if (data.passages.length && !data.vocab.length) out.push({ title: m("sugWordsTitle"), why: m("sugWordsWhy"), href: resume ? `/understand?key=${resume.surah}:${resume.from}` : "/understand" });
    if (!data.bookmarks.length) out.push({ title: m("sugBookmarkTitle"), why: m("sugBookmarkWhy"), href: "/quran" });
    if (data.sessions.length >= 3 && !data.journal.length) out.push({ title: m("sugReflectTitle"), why: m("sugReflectWhy"), href: "/journal?new=1" });
    const started = data.pathProgress.find((p) => p.completedSteps.length > 0);
    if (started) out.push({ title: m("sugPathTitle"), why: m("sugPathWhy"), href: `/paths?path=${started.id}` });
    if (!data.goals.length) out.push({ title: m("sugGoalTitle"), why: m("sugGoalWhy"), href: "/paths#goals" });
    return out.slice(0, 3);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, stats, surahs, m.lang]);

  return (
    <div className="space-y-6">
      {/* Welcome */}
      <section className="grain relative overflow-hidden rounded-3xl bg-forest-950 px-6 py-8 text-ivory md:px-10 md:py-10" aria-labelledby="welcome">
        <div className="pattern-girih pointer-events-none absolute inset-0 opacity-[0.12]" aria-hidden />
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[radial-gradient(circle,rgb(var(--glow-rgb)/0.3),transparent_65%)]" aria-hidden />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-gold/80">{formatDate(now.toISOString(), t.lang, { weekday: "long", day: "numeric", month: "long" })}</p>
            <h1 id="welcome" className="mt-3 font-display text-3xl font-light md:text-[42px] md:leading-tight">
              {t("dash.welcome")}
              {prefs.displayName ? `, ${prefs.displayName}` : ""}.
            </h1>
            <p className="mt-2 max-w-lg text-ivory/65">
              {t(greetingKey())}. {plan.items.length ? t("dash.planSummary", { n: plan.total }) : t("dash.nothingPlanned")}
              {stats.dueNow > 0 && ` ${t("dash.due", { n: stats.dueNow })}`}
            </p>
          </div>
        </div>
        {/* Primary action: continue exactly where the learner left off; secondary: a 5-minute review. */}
        <div className="relative mt-7 grid grid-cols-1 gap-3 md:grid-cols-[1.7fr_1fr]">
          <Link href={continueHref} className="group flex min-h-[92px] items-center justify-between gap-4 rounded-2xl bg-gold p-5 text-forest-950 shadow-[0_18px_50px_-18px_rgb(var(--glow-rgb)/0.95)] transition hover:bg-[var(--glow-hover)] focus-visible:outline-offset-4">
            <span className="min-w-0">
              <span className="block text-[11px] font-bold uppercase tracking-[0.2em] opacity-70">{t("dash.continue")}</span>
              <span className="mt-1 block truncate font-display text-xl md:text-2xl">{continueTitle}</span>
              <span className="block truncate text-sm opacity-75">{continueDetail}</span>
            </span>
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-forest-950 text-gold transition-transform group-hover:translate-x-1 rtl:group-hover:-translate-x-1" aria-hidden>
              <Icon.Arrow className="h-5 w-5" />
            </span>
          </Link>
          <Link href={quick.length ? "/revision?quick=1" : "/memorize"} className="group flex min-h-[92px] items-center gap-4 rounded-2xl border border-ivory/15 bg-white/[0.04] p-5 transition hover:border-gold/50 hover:bg-white/[0.07]">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-gold/40 text-gold" aria-hidden>
              <Icon.Repeat className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block font-semibold text-ivory">{qm("start")}</span>
              <span className="block text-xs text-ivory/60">{quick.length ? qm.tn("startSub", quick.length, { m: quickMinutes }) : qm("startNone")}</span>
            </span>
          </Link>
        </div>
        {status === "guest" && (
          <p className="relative mt-6 text-xs text-ivory/50">
            {t("dash.guestNote")}{" "}
            <Link href="/signup" className="text-gold underline">
              {t("dash.guestCta")}
            </Link>{" "}
            {t("dash.guestTail")}
          </p>
        )}
      </section>

      {/* The learner's place in the mushaf */}
      <Link href="/mushaf" className="group flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 transition hover:border-accent/60 hover:shadow-soft">
        <Icon.Mushaf className="h-7 w-7 shrink-0 text-accent" />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-ink">{prefs.mushaf.page > 1 ? mushaf("resume", { n: prefs.mushaf.page }) : mushaf("open")}</span>
          {khatam && (
            <>
              <span className="block text-xs text-ink-soft">{khatam.complete ? mushaf("done") : `${mushaf("progress", { n: khatam.done })} · ${mushaf("today", { done: khatam.today, target: khatam.target })}`}</span>
              <ProgressBar value={khatam.done} max={604} label={mushaf("khatam")} className="mt-2" />
            </>
          )}
        </span>
        <Icon.Arrow className="h-4 w-4 shrink-0 text-accent" />
      </Link>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.5fr_1fr]">
        {/* Today's plan */}
        <Card aria-labelledby="plan-title">
          <SectionTitle
            id="plan-title"
            eyebrow={t("dash.doneOf", { a: doneMinutes, b: plan.total })}
            title={t("dash.plan")}
            action={
              <label className="flex items-center gap-2 text-xs text-ink-soft">
                <Icon.Clock className="h-4 w-4" />
                <span className="sr-only">{m("dailyTime")}</span>
                <Select className="h-8 w-[92px] text-xs" value={prefs.dailyMinutes} onChange={(e) => updatePrefs({ dailyMinutes: Number(e.target.value) }).catch(() => {})}>
                  {[5, 10, 15, 20, 30, 45, 60, 90].map((min) => (
                    <option key={min} value={min}>
                      {m("minutes", { n: min })}
                    </option>
                  ))}
                </Select>
              </label>
            }
          />
          <ProgressBar value={doneMinutes} max={plan.total || 1} label={m("planCompletion")} className="mb-5" />
          {plan.notes.map((n) => (
            <p key={n} className="mb-4 rounded-lg bg-accent-soft/40 px-3 py-2 text-sm text-ink">
              {n}
            </p>
          ))}
          <ol className="space-y-2.5">
            {plan.items.map((item) => {
              const done = isDone(item);
              return (
                <li key={item.id} className={cx("rounded-xl border p-4 transition", done ? "border-line bg-surface-2/40" : "border-line hover:border-line-strong")}>
                  <div className="flex items-start gap-3">
                    <span className={cx("mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border", done ? "border-accent bg-accent text-on-primary" : "border-line-strong")} aria-hidden>
                      {done && <Icon.Check className="h-3 w-3" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                        <p className={cx("font-semibold", done ? "text-ink-soft line-through decoration-accent/60" : "text-ink")}>
                          {item.title}
                          {done && <span className="sr-only"> {m("doneToday")}</span>}
                        </p>
                        <span className="text-xs tabular-nums text-ink-soft">{m("minutes", { n: item.minutes })}</span>
                      </div>
                      <p className="mt-0.5 text-sm text-ink-soft">{item.detail}</p>
                      {openWhy === item.id && <p className="mt-2 rounded-lg bg-surface-2 px-3 py-2 text-[13px] leading-relaxed text-ink">{item.reason}</p>}
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <LinkButton href={item.href} size="sm" variant={done ? "secondary" : "primary"}>
                          {done ? m("openAgain") : m("start")}
                        </LinkButton>
                        <button className="text-xs font-semibold text-ink-soft hover:text-ink" onClick={() => setOpenWhy(openWhy === item.id ? null : item.id)} aria-expanded={openWhy === item.id}>
                          {m("whyThis")}
                        </button>
                        <button className="text-xs font-semibold text-ink-soft hover:text-danger" onClick={() => dismiss(item.id)}>
                          {m("skipToday")}
                        </button>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
          {plan.items.length === 0 && <EmptyState title={t("dash.cleared")}>{t("dash.clearedBody")}</EmptyState>}
          <div className="mt-4 flex flex-wrap justify-between gap-2 text-xs text-ink-soft">
            <span>{m("adaptNote")}</span>
            <span className="flex gap-3">
              {dismissedCount > 0 && (
                <button className="font-semibold text-accent hover:underline" onClick={restore}>
                  {m("restoreSkipped", { n: dismissedCount })}
                </button>
              )}
              <Link href="/settings#learning" className="font-semibold text-accent hover:underline">
                {m("editGoals")}
              </Link>
            </span>
          </div>
        </Card>

        <div className="space-y-6">
          {/* Memorisation progress */}
          <Card aria-labelledby="memo-title">
            <SectionTitle id="memo-title" eyebrow={m("memoEyebrow")} title={m("memoTitle")} />
            <div className="flex items-center gap-5">
              <Ring size={76} value={stats.passagesTotal ? (stats.statusCounts.familiar + stats.statusCounts.mastered) / stats.passagesTotal : 0} label={m("memoRing")} />
              <dl className="grid min-w-0 flex-1 grid-cols-2 gap-x-4 gap-y-2 text-xs">
                <div>
                  <dt className="text-ink-soft">{m("memorised")}</dt>
                  <dd className="font-display text-2xl text-ink">{stats.memorizedAyahs}</dd>
                </div>
                <div>
                  <dt className="text-ink-soft">{m("learning")}</dt>
                  <dd className="font-display text-2xl text-ink">{stats.learningAyahs}</dd>
                </div>
                <div className="col-span-2 text-xs text-ink-soft">{m("ayahsCounted")}</div>
              </dl>
            </div>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {(["difficult", "learning", "familiar", "mastered"] as const).map((s) => (
                <Badge key={s} tone={s === "mastered" ? "gold" : s === "familiar" ? "green" : s === "difficult" ? "red" : "neutral"}>
                  {t(`status.${s}`)} · {stats.statusCounts[s]}
                </Badge>
              ))}
            </div>
          </Card>

          {/* Revision queue */}
          <Card aria-labelledby="rev-title">
            <SectionTitle id="rev-title" eyebrow={m("revEyebrow")} title={m("revTitle")} action={queue.length > 0 && <LinkButton href="/revision" size="sm">{m("review")}</LinkButton>} />
            {queue.length ? (
              <ul className="space-y-2">
                {queue.slice(0, 4).map((p) => (
                  <li key={p.id} className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-sm">
                    <span className="font-medium text-ink">
                      {name(p.surah)} {p.from}–{p.to}
                    </span>
                    <span className="text-xs text-ink-soft">{m("dueWhen", { when: relativeDay(p.srs!.due, now, t.lang) })}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-soft">{data.passages.length ? m("nothingDue") : m("revEmpty")}</p>
            )}
            {upcoming.length > 0 && (
              <p className="mt-3 text-xs text-ink-soft">
                {m("nextUp", { list: upcoming.map((p) => `${name(p.surah)} ${p.from}–${p.to} (${relativeDay(p.srs!.due, now, t.lang)})`).join(" · ") })}
              </p>
            )}
          </Card>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
        {/* Weekly activity */}
        <Card className="md:col-span-2" aria-labelledby="week-title">
          <SectionTitle id="week-title" eyebrow={m("weekEyebrow")} title={m("weekTitle")} action={<Link href="/progress" className="text-xs font-semibold text-accent hover:underline">{m("allStats")}</Link>} />
          <BarChart data={stats.daily.map((d) => ({ label: formatDate(d.day + "T12:00:00", t.lang, { weekday: "short" }), value: d.minutes }))} label={m("weekChart")} unit={m("unitMinutes")} />
          <p className="mt-4 text-sm text-ink-soft">
            {stats.minutesLast7 > 0
              ? m.tn("weekSummary", stats.daily.filter((d) => d.sessions > 0).length, { m: stats.minutesLast7 })
              : m("weekNone")}
          </p>
        </Card>

        {/* Suggestions */}
        <Card aria-labelledby="next-title">
          <SectionTitle id="next-title" eyebrow={m("nextEyebrow")} title={m("nextTitle")} />
          {suggestions.length ? (
            <ul className="space-y-3">
              {suggestions.map((s) => (
                <li key={s.title}>
                  <Link href={s.href} className="group block rounded-xl border border-line p-3 transition hover:border-accent">
                    <p className="flex items-center justify-between gap-2 text-sm font-semibold text-ink">
                      {s.title}
                      <Icon.Arrow className="h-4 w-4 shrink-0 text-accent transition-transform group-hover:translate-x-0.5" />
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-ink-soft">{s.why}</p>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-soft">{m("nextEmpty")}</p>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
        {/* Recently studied */}
        <Card aria-labelledby="recent-title">
          <SectionTitle id="recent-title" eyebrow={m("recentEyebrow")} title={m("recentTitle")} />
          {recent.length ? (
            <ul className="divide-y divide-line">
              {recent.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">
                      {s.surah ? `${name(s.surah)}${s.from ? ` ${s.from}${s.to && s.to !== s.from ? `–${s.to}` : ""}` : ""}` : sessionLabel(s.type)}
                    </p>
                    <p className="text-xs text-ink-soft">
                      {sessionLabel(s.type)} · {m("minutes", { n: s.minutes })}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs text-ink-soft">{relativeDay(s.at, now, t.lang)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title={m("recentEmptyTitle")}>{m("recentEmptyBody")}</EmptyState>
          )}
        </Card>

        {/* Saved ayahs */}
        <Card aria-labelledby="saved-title">
          <SectionTitle id="saved-title" eyebrow={m("savedEyebrow")} title={m("savedTitle")} />
          {bookmarks.length ? (
            <ul className="space-y-2">
              {bookmarks.map((b) => (
                <li key={b.id}>
                  <Link href={`/quran/${b.surah}#ayah-${b.ayah}`} className="flex items-center justify-between rounded-lg border border-line px-3 py-2.5 text-sm transition hover:border-accent">
                    <span className="font-medium text-ink">
                      {name(b.surah)} {b.surah}:{b.ayah}
                    </span>
                    <Icon.BookmarkFill className="h-4 w-4 text-accent" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title={m("savedEmptyTitle")} action={<LinkButton href="/quran" size="sm" variant="secondary">{m("openQuran")}</LinkButton>}>
              {m("savedEmptyBody")}
            </EmptyState>
          )}
        </Card>

        {/* Goals */}
        <Card aria-labelledby="goals-title">
          <SectionTitle id="goals-title" eyebrow={m("goalsEyebrow")} title={m("goalsTitle")} action={<Link href="/paths#goals" className="text-xs font-semibold text-accent hover:underline">{m("manage")}</Link>} />
          {data.goals.length ? (
            <ul className="space-y-4">
              {data.goals.map((g) => {
                const v = goalValue(g, stats, data, now);
                return (
                  <li key={g.id}>
                    <div className="mb-1.5 flex items-baseline justify-between text-sm">
                      <span className="font-medium text-ink">{g.title}</span>
                      <span className="text-xs tabular-nums text-ink-soft">
                        {v} / {g.target} {goalMetricText(g.metric, t.lang).unit}
                      </span>
                    </div>
                    <ProgressBar value={v} max={g.target} label={g.title} />
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState title={m("goalsEmptyTitle")} action={<LinkButton href="/paths#goals" size="sm" variant="secondary">{m("addGoal")}</LinkButton>}>
              {m("goalsEmptyBody")}
            </EmptyState>
          )}
          <p className="mt-4 text-xs text-ink-soft">{m.tn("activeDays", stats.activeDaysLast30)}</p>
        </Card>
      </div>
    </div>
  );
}
