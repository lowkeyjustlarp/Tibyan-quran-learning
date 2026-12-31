"use client";
import { langInfo } from "@/lib/languages";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useUserData } from "@/lib/data/UserDataProvider";
import { useSurah, useSurahList } from "@/lib/quran/hooks";
import { fetchTafsir, type TafsirResponse } from "@/lib/quran/content";
import { TAFSIRS, TEXT_SOURCE, translationInfo } from "@/lib/quran/sources";
import { choicesFor, mulberry32, pickBlanks, tokenize } from "@/lib/practice";
import { isDue } from "@/lib/srs";
import { generateDailyPlan } from "@/lib/plan";
import type { SurahData, SurahMeta } from "@/lib/quran/types";
import { Badge, Button, Card, EmptyState, LinkButton, Notice, Segmented, Select, SourceTag, Spinner, cx } from "@/components/ui";
import { useMessages } from "@/lib/useMessages";
import { studyToolsMessages } from "@/messages/tutor";

type Tool = "card" | "questions" | "vocab" | "schedule";

export function StudyTools({ ctx }: { ctx: { surah: number; ayah: number } }) {
  const [tool, setTool] = useState<Tool>("card");
  const t = useMessages(studyToolsMessages);
  return (
    <div>
      <Segmented<Tool>
        label={t("toolLabel")}
        value={tool}
        onChange={setTool}
        options={[
          { value: "card", label: t("toolCard") },
          { value: "questions", label: t("toolQuestions") },
          { value: "vocab", label: t("toolVocab") },
          { value: "schedule", label: t("toolSchedule") },
        ]}
      />
      <div className="mt-5">
        {tool === "card" && <StudyCard ctx={ctx} />}
        {tool === "questions" && <Questions surahNumber={ctx.surah} />}
        {tool === "vocab" && <VocabDrill />}
        {tool === "schedule" && <Schedule />}
      </div>
    </div>
  );
}

function StudyCard({ ctx }: { ctx: { surah: number; ayah: number } }) {
  const { prefs } = useUserData();
  const surah = useSurah(ctx.surah, prefs.translation);
  const [tafsirId, setTafsirId] = useState(langInfo(prefs.uiLang).tafsir);
  const [tafsir, setTafsir] = useState<{ key: string; data: TafsirResponse | null; error: string | null } | null>(null);
  const key = `${ctx.surah}:${ctx.ayah}`;
  const reqKey = `${key}|${tafsirId}`;

  useEffect(() => {
    let alive = true;
    fetchTafsir(key, tafsirId)
      .then((d) => alive && setTafsir({ key: reqKey, data: d, error: null }))
      .catch((e: Error) => alive && setTafsir({ key: reqKey, data: null, error: e.message }));
    return () => {
      alive = false;
    };
  }, [key, tafsirId, reqKey]);

  const ayah = surah.data?.ayahs.find((a) => a.n === ctx.ayah);
  const t = translationInfo(prefs.translation);
  const m = useMessages(studyToolsMessages);
  const current = tafsir?.key === reqKey ? tafsir : null;
  if (surah.loading) return <Spinner />;
  if (surah.error || !ayah) return <Notice tone="error">{surah.error ?? m("ayahNotFound")}</Notice>;
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-xl text-ink">
          {surah.data!.transliteration} {key}
        </h2>
        <LinkButton href={`/understand?key=${key}`} size="sm" variant="secondary">
          {m("openUnderstand")}
        </LinkButton>
      </div>
      <div className="mt-5 space-y-5">
        <section>
          <SourceTag kind="scripture">{TEXT_SOURCE.name}</SourceTag>
          <p className="quran mt-3 text-right text-ink" style={{ fontSize: prefs.arabicSize }} lang="ar">
            {ayah.ar}
          </p>
        </section>
        <section>
          <SourceTag kind="translation">
            {t.name} ({t.translator})
          </SourceTag>
          <p className="mt-2 text-[15px] leading-relaxed text-ink"><span lang={translationInfo(prefs.translation).language}>{ayah.tr[prefs.translation]}</span></p>
        </section>
        <section>
          <div className="flex flex-wrap items-center gap-2">
            <SourceTag kind="tafsir">{TAFSIRS.find((x) => x.id === tafsirId)?.name}</SourceTag>
            <Select aria-label={m("tafsirSource")} className="!h-8 max-w-[260px] text-xs" value={tafsirId} onChange={(e) => setTafsirId(e.target.value)}>
              {TAFSIRS.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name} ({x.language.toUpperCase()})
                </option>
              ))}
            </Select>
          </div>
          <div className="mt-3 max-h-[420px] space-y-3 overflow-y-auto pe-2 text-[14.5px] leading-relaxed text-ink">
            {!current ? (
              <Spinner label={m("loadingTafsir")} />
            ) : current.error ? (
              <Notice>{m("tafsirUnavailable", { error: current.error })}</Notice>
            ) : (
              <>
                {current.data!.covers.length > 1 && <p className="text-xs text-ink-soft">{m("covers", { list: current.data!.covers.join(", ") })}</p>}
                {current.data!.paragraphs.map((p, i) => (
                  <p key={i} dir="auto">
                    {p}
                  </p>
                ))}
                <p className="text-[11px] text-ink-soft">
                  {current.data!.name} — {current.data!.author} · {m("via")} {current.data!.provider}
                </p>
              </>
            )}
          </div>
        </section>
      </div>
    </Card>
  );
}

type Question =
  | { kind: "next"; ayahN: number; prompt: string; answer: string; promptN: number }
  | { kind: "missing"; ayahN: number; tokens: string[]; blank: number; choices: string[] }
  | { kind: "surah"; ayahN: number; text: string; choices: SurahMeta[]; correct: number };

function makeQuestion(s: SurahData, list: SurahMeta[] | null, seed: number): Question {
  const rnd = mulberry32(seed);
  const kinds: Question["kind"][] = s.ayahs.length > 1 ? ["next", "missing", "surah"] : ["missing", "surah"];
  const kind = kinds[seed % kinds.length];
  if (kind === "next") {
    const i = Math.floor(rnd() * (s.ayahs.length - 1));
    return { kind, ayahN: s.ayahs[i + 1].n, promptN: s.ayahs[i].n, prompt: s.ayahs[i].ar, answer: s.ayahs[i + 1].ar };
  }
  const a = s.ayahs[Math.floor(rnd() * s.ayahs.length)];
  if (kind === "missing") {
    const tokens = tokenize(a.ar);
    const [blank] = pickBlanks(tokens, 0.01, seed);
    const pool = s.ayahs.flatMap((x) => tokenize(x.ar).filter((t) => t.isWord).map((t) => t.text));
    return { kind, ayahN: a.n, tokens: tokens.map((t) => t.text), blank: blank ?? 0, choices: choicesFor(tokens[blank ?? 0].text, pool, seed + 7) };
  }
  const others = (list ?? []).filter((x) => x.number !== s.number);
  const picks: SurahMeta[] = [];
  while (picks.length < 3 && others.length) picks.push(others.splice(Math.floor(rnd() * others.length), 1)[0]);
  const self = (list ?? []).find((x) => x.number === s.number) ?? s;
  const choices = [...picks];
  choices.splice(Math.floor(rnd() * (choices.length + 1)), 0, self);
  return { kind: "surah", ayahN: a.n, text: a.ar, choices, correct: s.number };
}

function Questions({ surahNumber }: { surahNumber: number }) {
  const { prefs } = useUserData();
  const surah = useSurah(surahNumber, prefs.translation);
  const { data: list } = useSurahList();
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 100000));
  const [picked, setPicked] = useState<string | number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [score, setScore] = useState({ right: 0, total: 0 });
  const q = useMemo(() => (surah.data ? makeQuestion(surah.data, list, seed) : null), [surah.data, list, seed]);
  const t = useMessages(studyToolsMessages);

  if (surah.loading || !q) return <Spinner />;
  if (surah.error) return <Notice tone="error">{surah.error}</Notice>;
  const s = surah.data!;
  const next = () => {
    setSeed((x) => x + 1);
    setPicked(null);
    setRevealed(false);
  };
  const choose = (v: string | number, correct: boolean) => {
    if (picked !== null) return;
    setPicked(v);
    setScore((x) => ({ right: x.right + (correct ? 1 : 0), total: x.total + 1 }));
  };
  const big = { fontSize: Math.max(24, prefs.arabicSize - 4) };

  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge tone="gold">{t("from", { name: s.transliteration })}</Badge>
          <span className="text-xs text-ink-soft">{t("noAi")}</span>
        </div>
        <span className="text-xs tabular-nums text-ink-soft" aria-live="polite">
          {t("score", { right: score.right, total: score.total })}
        </span>
      </div>

      {q.kind === "next" && (
        <div>
          <p className="text-sm font-semibold text-ink">{t("nextPrompt")}</p>
          <p className="mt-1 text-xs text-ink-soft">{t("ayahRef", { key: `${s.number}:${q.promptN}` })}</p>
          <p className="quran mt-3 text-right text-ink" style={big} lang="ar">
            {q.prompt}
          </p>
          <div className="mt-4 rounded-xl border border-dashed border-line-strong p-4">
            {revealed ? (
              <>
                <p className="quran text-right text-ink" style={big} lang="ar">
                  {q.answer}
                </p>
                <p className="mt-1 text-xs text-ink-soft">{t("ayahRef", { key: `${s.number}:${q.ayahN}` })}</p>
              </>
            ) : (
              <Button variant="secondary" onClick={() => setRevealed(true)}>
                {t("reveal")}
              </Button>
            )}
          </div>
          {revealed && picked === null && (
            <div className="mt-3 flex gap-2">
              <Button size="sm" onClick={() => choose("yes", true)}>
                {t("remembered")}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => choose("no", false)}>
                {t("neededHelp")}
              </Button>
            </div>
          )}
        </div>
      )}

      {q.kind === "missing" && (
        <div>
          <p className="text-sm font-semibold text-ink">{t("missingPrompt")}</p>
          <p className="mt-1 text-xs text-ink-soft">{t("missingNote", { key: `${s.number}:${q.ayahN}` })}</p>
          <p className="quran mt-3 text-right text-ink" style={big} lang="ar">
            {q.tokens.map((t, i) => (
              <span key={i}>
                {i === q.blank ? (
                  <span className={cx("mx-1 inline-block min-w-[3em] rounded-md border-b-2 px-1 text-center", picked === null ? "border-accent text-transparent" : "border-accent text-accent")}>{picked === null ? "…" : t}</span>
                ) : (
                  t
                )}{" "}
              </span>
            ))}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2" dir="rtl">
            {q.choices.map((c, i) => {
              const correct = c === q.tokens[q.blank];
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => choose(c, correct)}
                  disabled={picked !== null}
                  className={cx(
                    "quran rounded-xl border px-3 py-2 text-[22px] transition",
                    picked === null ? "border-line-strong hover:border-accent" : correct ? "border-emerald-600 bg-emerald-600/10" : picked === c ? "border-danger bg-danger/10" : "border-line opacity-60",
                  )}
                  lang="ar"
                >
                  {c}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {q.kind === "surah" && (
        <div>
          <p className="text-sm font-semibold text-ink">{t("surahPrompt")}</p>
          <p className="quran mt-3 text-right text-ink" style={big} lang="ar">
            {q.text}
          </p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {q.choices.map((c) => {
              const correct = c.number === q.correct;
              return (
                <button
                  key={c.number}
                  type="button"
                  disabled={picked !== null}
                  onClick={() => choose(c.number, correct)}
                  className={cx(
                    "rounded-xl border px-3 py-2.5 text-start text-sm transition",
                    picked === null ? "border-line-strong hover:border-accent" : correct ? "border-emerald-600 bg-emerald-600/10" : picked === c.number ? "border-danger bg-danger/10" : "border-line opacity-60",
                  )}
                >
                  <span className="font-semibold">{c.transliteration}</span> <span className="text-ink-soft">· {c.translation}</span>
                </button>
              );
            })}
          </div>
          {picked !== null && (
            <p className="mt-3 text-xs text-ink-soft">
              {t("answer", { key: `${q.correct}:${q.ayahN}` })}
            </p>
          )}
        </div>
      )}

      {picked !== null && (
        <p className="mt-4 text-sm font-semibold" aria-live="polite">
          {(q.kind === "missing" && picked === q.tokens[q.blank]) || (q.kind === "surah" && picked === q.correct) || picked === "yes" ? t("right") : t("wrong")}
        </p>
      )}
      <div className="mt-5 flex gap-2">
        <Button onClick={next}>{t("nextQuestion")}</Button>
        <LinkButton href={`/memorize?surah=${s.number}&from=${q.ayahN}&to=${q.ayahN}`} variant="ghost">
          {t("practise")}
        </LinkButton>
      </div>
    </Card>
  );
}

function VocabDrill() {
  const { data, reviewVocab } = useUserData();
  const queue = useMemo(() => {
    const due = data.vocab.filter((w) => isDue(w.srs) || !w.srs);
    return due.length ? due : data.vocab;
  }, [data.vocab]);
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(false);
  const t = useMessages(studyToolsMessages);
  if (!data.vocab.length)
    return (
      <EmptyState title={t("vocabEmptyTitle")} action={<LinkButton href="/understand?key=1:2">{t("vocabEmptyAction")}</LinkButton>}>
        {t("vocabEmptyBody")}
      </EmptyState>
    );
  const w = queue[i % queue.length];
  const rate = async (r: "difficult" | "good") => {
    await reviewVocab(w.id, r).catch(() => {});
    setShown(false);
    setI((x) => x + 1);
  };
  return (
    <Card className="text-center">
      <p className="text-xs text-ink-soft">
        {t("cardOf", { n: (i % queue.length) + 1, total: queue.length })}
      </p>
      <p className="quran mt-4 text-[44px] text-ink" lang="ar">
        {w.arabic}
      </p>
      {shown ? (
        <div className="mt-3">
          {w.transliteration && <p className="text-sm italic text-ink-soft">{w.transliteration}</p>}
          <p className="mt-1 text-lg font-semibold text-ink">{w.meaning}</p>
          <p className="mt-1 text-[11px] text-ink-soft">
            {t("meaningFrom", { source: w.meaningSource })} ·{" "}
            <Link href={`/understand?key=${w.ayahKey}`} className="text-accent hover:underline">
              {t("fromKey", { key: w.ayahKey })}
            </Link>
          </p>
          <div className="mt-5 flex justify-center gap-2">
            <Button variant="secondary" onClick={() => rate("difficult")}>
              {t("again")}
            </Button>
            <Button onClick={() => rate("good")}>{t("knewIt")}</Button>
          </div>
        </div>
      ) : (
        <Button className="mt-6" onClick={() => setShown(true)}>
          {t("showMeaning")}
        </Button>
      )}
    </Card>
  );
}

function Schedule() {
  const { prefs, data } = useUserData();
  const { data: surahs } = useSurahList();
  const plan = useMemo(() => generateDailyPlan(prefs, data, surahs), [prefs, data, surahs]);
  const t = useMessages(studyToolsMessages);
  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-xl text-ink">{t("scheduleTitle", { n: plan.total })}</h2>
        <LinkButton href="/settings#learning" size="sm" variant="ghost">
          {t("adjust")}
        </LinkButton>
      </div>
      {plan.notes.map((n) => (
        <Notice key={n}>{n}</Notice>
      ))}
      <ol className="mt-3 space-y-3">
        {plan.items.map((it) => (
          <li key={it.id} className="rounded-xl border border-line p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Link href={it.href} className="font-semibold text-ink hover:text-accent">
                {it.title}
              </Link>
              <span className="text-xs text-ink-soft">{t("minutes", { n: it.minutes })}</span>
            </div>
            <p className="mt-0.5 text-sm text-ink-soft">{it.detail}</p>
            <p className="mt-2 text-xs text-ink-soft">
              <strong className="text-ink">{t("why")}</strong> {it.reason}
            </p>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-xs text-ink-soft">{t("scheduleNote", { n: prefs.dailyMinutes })}</p>
    </Card>
  );
}
