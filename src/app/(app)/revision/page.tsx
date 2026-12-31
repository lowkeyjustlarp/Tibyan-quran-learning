"use client";
import { RecitationRecorder } from "@/components/recording/RecitationRecorder";
import { DifficultAyahButton, MarkableAyah, MarkingToggle, useMistakeMarks } from "@/components/memorize/MarkableAyah";
import Link from "next/link";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { quickMessages } from "@/messages/quick";
import { useUserData } from "@/lib/data/UserDataProvider";
import { useSurah, useSurahList } from "@/lib/quran/hooks";
import { useT } from "@/lib/i18n";
import { daysOverdue, formatInterval, isDue, previewIntervals, quickReviewSet, RATINGS, revisionQueue } from "@/lib/srs";
import { dayKey, formatDate, relativeDay } from "@/lib/dates";
import { computeStats } from "@/lib/stats";
import type { Passage, Rating } from "@/lib/data/types";
import { BarChart } from "@/components/charts";
import { Badge, Button, Card, Dialog, EmptyState, Input, LinkButton, Notice, PageHeader, SectionTitle, Spinner, cx, AyahSkeleton } from "@/components/ui";
import { Icon } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { useMessages } from "@/lib/useMessages";
import { revisionMsgs } from "@/messages/revision";

const RATING_STYLE: Record<Rating, string> = {
  difficult: "border-danger/40 hover:bg-danger/10",
  challenging: "border-amber-600/40 hover:bg-amber-500/10",
  good: "border-emerald-700/40 hover:bg-emerald-600/10",
  easy: "border-accent/50 hover:bg-accent-soft/50",
};

const elapsedMinutes = (since: number) => Math.max(1, Math.round((Date.now() - since) / 60000));

function ReviewCard({ passage, onDone }: { passage: Passage; onDone: () => void }) {
  const t = useT();
  const m = useMessages(revisionMsgs);
  const toast = useToast();
  const { prefs, reviewPassage, postponePassage } = useUserData();
  const { data: surah, error } = useSurah(passage.surah, prefs.translation);
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [marking, setMarking] = useState(false);
  const marks = useMistakeMarks("review");
  const started = useRef(0);
  const [now] = useState(() => new Date());
  useEffect(() => {
    started.current = Date.now();
  }, []);
  const preview = previewIntervals(passage.srs);
  const ayahs = surah?.ayahs.slice(passage.from - 1, passage.to) ?? [];
  const overdue = passage.srs ? daysOverdue(passage.srs, now) : 0;

  const rate = async (r: Rating) => {
    setBusy(true);
    try {
      const minutes = elapsedMinutes(started.current);
      const next = await reviewPassage(passage.id, r, minutes);
      if (next?.srs) toast(m("nextReviewToast", { rel: relativeDay(next.srs.due, now, t.lang), date: formatDate(next.srs.due, t.lang, { day: "numeric", month: "short" }) }), "success");
      onDone();
    } catch {
      setBusy(false);
    }
  };

  return (
    <Card className="overflow-hidden p-0 md:p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 md:px-6">
        <div>
          <p className="font-display text-xl text-ink">
            {surah?.transliteration ?? m("surahN", { n: passage.surah })} {passage.from}–{passage.to}
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-ink-soft">
            <Badge tone={passage.status === "difficult" ? "red" : passage.status === "mastered" ? "gold" : "neutral"}>{t(`status.${passage.status}`)}</Badge>
            {overdue > 0 ? <span className="font-semibold text-danger">{m.tn("daysOverdue", overdue)}</span> : <span>{m("dueToday")}</span>}
            {passage.srs && <span>· {passage.srs.reps === 0 && passage.srs.interval === 0 ? m("firstReview") : m("intervalReviewed", { interval: formatInterval(Math.max(1, passage.srs.interval), t.lang), n: passage.srs.reps })}</span>}
          </p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="ghost" onClick={() => postponePassage(passage.id, 1).then(() => { toast(m("postponedOne")); onDone(); }).catch(() => {})}>
            {m("postponeOne")}
          </Button>
        </div>
      </div>
      <div className="px-5 py-6 md:px-8">
        {error && <Notice tone="error">{error}</Notice>}
        {!surah && !error && <AyahSkeleton lines={2} />}
        {surah && (
          <>
            <p className="mb-4 text-sm text-ink-soft">{revealed ? m("compare") : m("reciteWhole")}</p>
            <div className="space-y-4">
              {ayahs.map((a) =>
                revealed ? (
                  <div key={a.n}>
                    <MarkableAyah surah={passage.surah} ayah={a.n} text={a.ar} arabicSize={prefs.arabicSize} marks={marks} marking={marking} suffix={<span className="font-sans text-sm text-accent">﴿{a.n}﴾</span>} />
                    <div className="mt-1 flex justify-end">
                      <DifficultAyahButton surah={passage.surah} ayah={a.n} marks={marks} />
                    </div>
                  </div>
                ) : (
                  <p key={a.n} className="quran hide-recall text-right text-ink" style={{ fontSize: prefs.arabicSize }} lang="ar" aria-hidden>
                    {a.ar} <span className="font-sans text-sm text-accent">﴿{a.n}﴾</span>
                  </p>
                ),
              )}
            </div>
            {revealed && (
              <div className="mt-5">
                <MarkingToggle marking={marking} onToggle={() => setMarking((v) => !v)} count={marks.count} />
              </div>
            )}
            {!revealed ? (
              <div className="mt-6 flex flex-wrap gap-2">
                <Button onClick={() => setRevealed(true)}>
                  <Icon.Eye className="h-4 w-4" /> {m("revealPassage")}
                </Button>
                <LinkButton href={`/memorize?surah=${passage.surah}&from=${passage.from}&to=${passage.to}&mode=ayah`} variant="secondary">
                  {m("practiseAyah")}
                </LinkButton>
              </div>
            ) : (
              <div className="mt-8">
                <p className="mb-3 text-sm font-semibold text-ink">{m("howWell")}</p>
                <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                  {RATINGS.map((r) => (
                    <button key={r} disabled={busy} onClick={() => rate(r)} className={cx("rounded-xl border bg-surface px-3 py-3 text-start transition disabled:opacity-50", RATING_STYLE[r])}>
                      <span className="block font-semibold text-ink">{t(`rating.${r}`)}</span>
                      <span className="block text-xs text-ink-soft">{m("nextIn", { interval: formatInterval(preview[r], t.lang) })}</span>
                    </button>
                  ))}
                </div>
                <RecitationRecorder className="mt-6" surah={passage.surah} from={passage.from} to={passage.to} ayahs={ayahs.map((a) => ({ g: a.g, n: a.n }))} />
              </div>
            )}
          </>
        )}
      </div>
    </Card>
  );
}

/** One-tap focused review: about five minutes of the passages that need attention most. */
function QuickReview() {
  const q = useMessages(quickMessages);
  const { data } = useUserData();
  const [startedAt] = useState(() => Date.now());
  const [plan] = useState(() => quickReviewSet(data.passages, data.mistakes, new Date(), 5));
  const [done, setDone] = useState<string[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const [finishedIn, setFinishedIn] = useState<number | null>(null);
  useEffect(() => {
    const id = setInterval(() => setElapsed(Math.floor((Date.now() - startedAt) / 60000)), 15000);
    return () => clearInterval(id);
  }, [startedAt]);
  const remaining = plan.filter((x) => !done.includes(x.passage.id));
  const current = remaining[0];
  const passage = current ? (data.passages.find((p) => p.id === current.passage.id) ?? current.passage) : null;
  const left = Math.max(0, 5 - elapsed);

  if (!plan.length)
    return (
      <EmptyState title={q("none")} action={<LinkButton href="/memorize">{q("full")}</LinkButton>}>
        {q("noneBody")}
      </EmptyState>
    );
  if (!passage || finishedIn !== null)
    return (
      <Card className="text-center">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-accent-soft text-accent" aria-hidden>
          <Icon.Check className="h-7 w-7" />
        </div>
        <h2 className="font-display text-2xl text-ink">{q("doneTitle")}</h2>
        <p className="mt-2 text-ink-soft" role="status">
          {q.tn("doneBody", done.length, { m: Math.max(1, finishedIn ?? elapsed) })}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <LinkButton href="/dashboard">{q("back")}</LinkButton>
          <LinkButton href="/revision" variant="secondary">
            {q("full")}
          </LinkButton>
        </div>
      </Card>
    );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="font-display text-lg tabular-nums text-ink">{q("progress", { i: done.length + 1, n: plan.length })}</span>
          <Badge tone={current.reason === "overdue" || current.reason === "mistakes" ? "red" : "gold"}>{q(`reason_${current.reason}`)}</Badge>
        </div>
        <div className="flex items-center gap-3 text-sm text-ink-soft" aria-live="polite">
          <Icon.Clock className="h-4 w-4" />
          {left > 0 ? q("timeLeft", { m: left }) : q("timeUp")}
          <button className="text-xs font-semibold text-accent hover:underline" onClick={() => setFinishedIn(Math.max(1, Math.round((Date.now() - startedAt) / 60000)))}>
            {q("exit")}
          </button>
        </div>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-surface-2" aria-hidden>
        <div className="h-full rounded-full bg-gradient-to-r from-gold-deep to-gold transition-[width] duration-500" style={{ width: `${(done.length / plan.length) * 100}%` }} />
      </div>
      {passage.srs && !isDue(passage.srs, new Date(startedAt)) && <Notice>{q("early")}</Notice>}
      <div key={passage.id} className="animate-rise [animation-duration:0.5s]">
        <ReviewCard
          passage={passage}
          onDone={() => {
            const next = [...done, passage.id];
            setDone(next);
            if (next.length >= plan.length) setFinishedIn(Math.max(1, Math.round((Date.now() - startedAt) / 60000)));
          }}
        />
      </div>
    </div>
  );
}

function RevisionRouter() {
  const params = useSearchParams();
  const q = useMessages(quickMessages);
  if (params.get("quick") === "1")
    return (
      <>
        <PageHeader eyebrow={q("start")} title={q("title")} description={q("desc")} />
        <QuickReview />
      </>
    );
  return <RevisionPage />;
}

export default function RevisionRoute() {
  return (
    <Suspense fallback={<Spinner />}>
      <RevisionRouter />
    </Suspense>
  );
}

function RevisionPage() {
  const t = useT();
  const m = useMessages(revisionMsgs);
  const toast = useToast();
  const { data, reschedulePassage, postponePassage, remove } = useUserData();
  const { data: surahs } = useSurahList();
  const [tick, setTick] = useState(0);
  const now = useMemo(() => new Date(), [tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const queue = useMemo(() => revisionQueue(data.passages, now, data.mistakes), [data.passages, data.mistakes, now]);
  const [skipped, setSkipped] = useState<string[]>([]);
  const current = queue.find((p) => !skipped.includes(p.id)) ?? null;
  const stats = useMemo(() => computeStats(data, now), [data, now]);
  const [editing, setEditing] = useState<Passage | null>(null);
  const [date, setDate] = useState("");
  const name = (n: number) => surahs?.find((s) => s.number === n)?.transliteration ?? m("surahN", { n });

  const upcoming = data.passages.filter((p) => p.srs && !queue.includes(p)).sort((a, b) => a.srs!.due.localeCompare(b.srs!.due));
  const grouped = upcoming.reduce<Record<string, Passage[]>>((acc, p) => {
    const k = dayKey(p.srs!.due);
    (acc[k] ??= []).push(p);
    return acc;
  }, {});
  const history = data.reviews.filter((r) => r.kind === "passage").sort((a, b) => b.at.localeCompare(a.at)).slice(0, 12);
  const passageById = new Map(data.passages.map((p) => [p.id, p]));

  return (
    <>
      <PageHeader
        eyebrow={t("nav.revision")}
        title={m("title")}
        description={m("desc")}
        actions={<LinkButton href="/memorize" variant="secondary">{m("addPassage")}</LinkButton>}
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-6">
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <Badge tone="gold">{m("dueCount", { n: queue.length })}</Badge>
            <span className="text-ink-soft">{m.tn("reviewsLast7", stats.reviewsLast7)}</span>
            {skipped.length > 0 && (
              <button className="text-xs font-semibold text-accent hover:underline" onClick={() => setSkipped([])}>
                {m("bringBack", { n: skipped.length })}
              </button>
            )}
          </div>
          {current ? (
            <div key={current.id + tick} className="animate-rise [animation-duration:0.5s]">
              <ReviewCard passage={current} onDone={() => setTick((x) => x + 1)} />
              {queue.length > 1 && (
                <button className="mt-3 text-xs font-semibold text-ink-soft hover:text-ink" onClick={() => setSkipped((s) => [...s, current.id])}>
                  {m("skip")}
                </button>
              )}
            </div>
          ) : (
            <EmptyState
              title={data.passages.length ? t("rev.caughtUp") : m("emptyTitle")}
              action={!data.passages.length && <LinkButton href="/memorize">{m("openStudio")}</LinkButton>}
            >
              {data.passages.length ? t("rev.caughtUpBody") : m("emptyBody")}
            </EmptyState>
          )}

          {queue.length > 1 && (
            <Card>
              <SectionTitle eyebrow={m("priorityOrder")} title={m("dueNow")} />
              <p className="mb-3 text-xs text-ink-soft">{m("priorityNote")}</p>
              <ol className="divide-y divide-line">
                {queue.map((p, i) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <span className="flex items-center gap-3">
                      <span className="w-5 text-xs tabular-nums text-ink-soft">{i + 1}</span>
                      <span className="font-medium text-ink">
                        {name(p.surah)} {p.from}–{p.to}
                      </span>
                      {p.status === "difficult" && <Badge tone="red">{t("status.difficult")}</Badge>}
                    </span>
                    <span className="text-xs text-ink-soft">{p.srs && daysOverdue(p.srs) > 0 ? m("dOverdue", { n: daysOverdue(p.srs) }) : m("today")}</span>
                  </li>
                ))}
              </ol>
            </Card>
          )}

          <Card>
            <SectionTitle eyebrow={m("retentionTrend")} title={m("goodPerWeek")} />
            {stats.reviewsTotal ? (
              <>
                <BarChart data={stats.retention.map((w) => ({ label: formatDate(w.weekStart + "T12:00:00", t.lang, { day: "numeric", month: "short" }), value: w.goodShare == null ? 0 : Math.round(w.goodShare * 100) }))} label={m("chartLabel")} unit="%" />
                <p className="mt-3 text-xs text-ink-soft">{m.tn("weeksNote", stats.reviewsTotal)}</p>
              </>
            ) : (
              <p className="text-sm text-ink-soft">{m("trendLater")}</p>
            )}
          </Card>

          <Card>
            <SectionTitle eyebrow={m("history")} title={m("recentReviews")} />
            {history.length ? (
              <ul className="divide-y divide-line text-sm">
                {history.map((r) => {
                  const p = passageById.get(r.passageId);
                  return (
                    <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <span className="font-medium text-ink">{p ? `${name(p.surah)} ${p.from}–${p.to}` : m("removedPassage")}</span>
                      <span className="flex items-center gap-3 text-xs text-ink-soft">
                        <Badge tone={r.rating === "difficult" ? "red" : r.rating === "easy" ? "gold" : r.rating === "good" ? "green" : "neutral"}>{t(`rating.${r.rating}`)}</Badge>
                        {formatInterval(Math.max(1, r.prevInterval), t.lang)} → {formatInterval(r.nextInterval, t.lang)}
                        <span>{relativeDay(r.at, now, t.lang)}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-ink-soft">{m("noReviews")}</p>
            )}
          </Card>
        </div>

        <aside className="space-y-6" aria-label={m("upcomingAria")}>
          <Card>
            <SectionTitle eyebrow={m("schedule")} title={m("upcoming")} />
            {Object.keys(grouped).length ? (
              <div className="space-y-4">
                {Object.entries(grouped)
                  .slice(0, 10)
                  .map(([day, ps]) => (
                    <div key={day}>
                      <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-accent">
                        {relativeDay(day + "T12:00:00", now, t.lang)} · {formatDate(day + "T12:00:00", t.lang, { weekday: "short", day: "numeric", month: "short" })}
                      </p>
                      <ul className="space-y-1.5">
                        {ps.map((p) => (
                          <li key={p.id} className="flex items-center justify-between gap-2 rounded-lg border border-line px-3 py-2 text-sm">
                            <span className="truncate text-ink">
                              {name(p.surah)} {p.from}–{p.to}
                            </span>
                            <button
                              className="shrink-0 text-xs font-semibold text-accent hover:underline"
                              onClick={() => {
                                setEditing(p);
                                setDate(dayKey(p.srs!.due));
                              }}
                            >
                              {m("reschedule")}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
              </div>
            ) : (
              <p className="text-sm text-ink-soft">{m("nothingBeyond")}</p>
            )}
          </Card>
          <Card>
            <SectionTitle eyebrow={m("howItWorks")} title={m("theSchedule")} />
            <ul className="space-y-2 text-sm text-ink-soft">
              <li><strong className="text-ink">{t("rating.difficult")}</strong> — {m("ruleDifficult")}</li>
              <li><strong className="text-ink">{t("rating.challenging")}</strong> — {m("ruleChallenging")}</li>
              <li><strong className="text-ink">{t("rating.good")}</strong> — {m("ruleGood")}</li>
              <li><strong className="text-ink">{t("rating.easy")}</strong> — {m("ruleEasy")}</li>
            </ul>
            <p className="mt-3 text-xs text-ink-soft">{m("missedDay")}</p>
          </Card>
        </aside>
      </div>

      <Dialog
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing ? m("rescheduleTitle", { name: `${name(editing.surah)} ${editing.from}–${editing.to}` }) : ""}
        footer={
          <>
            <Button
              variant="danger"
              onClick={() => {
                if (editing && confirm(m("confirmRemove"))) {
                  remove("passages", editing.id).then(() => toast(m("removed"))).catch(() => {});
                  setEditing(null);
                }
              }}
            >
              {m("removePassage")}
            </Button>
            <Button
              onClick={() => {
                if (!editing || !date) return;
                const d = new Date(`${date}T00:00:00`);
                if (Number.isNaN(d.getTime())) return toast(m("invalidDate"), "error");
                reschedulePassage(editing.id, d).then(() => toast(m("rescheduledTo", { date: formatDate(d.toISOString(), t.lang) }), "success")).catch(() => {});
                setEditing(null);
              }}
            >
              {m("saveDate")}
            </Button>
          </>
        }
      >
        <label className="block text-sm font-semibold text-ink">
          {m("reviewOn")}
          <Input type="date" className="mt-1" min={dayKey(new Date())} value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <div className="mt-3 flex flex-wrap gap-2">
          {[1, 3, 7].map((d) => (
            <Button
              key={d}
              size="sm"
              variant="secondary"
              onClick={() => {
                if (!editing) return;
                postponePassage(editing.id, d).then(() => toast(m.tn("postponedBy", d))).catch(() => {});
                setEditing(null);
              }}
            >
              {m.tn("postponeN", d)}
            </Button>
          ))}
        </div>
        <p className="mt-4 text-xs text-ink-soft">
          <Link href={editing ? `/memorize?surah=${editing.surah}&from=${editing.from}&to=${editing.to}` : "/memorize"} className="text-accent underline">
            {m("practiseNow")}
          </Link>
        </p>
      </Dialog>
    </>
  );
}
