"use client";
import { useEffect, useRef, useState } from "react";
import { Select } from "@/components/controls";
import { Icon } from "@/components/icons";
import { Button, Card, LinkButton, Notice, PageHeader, ProgressBar, Segmented, Spinner, cx } from "@/components/ui";
import { buildRound, neighbours, opening, type ConnectQuestion, type ConnectScope, type QuizAyah } from "@/lib/connect";
import { useUserData } from "@/lib/data/UserDataProvider";
import { quran } from "@/lib/quran/client";
import { useSurahList } from "@/lib/quran/hooks";
import { ayahOfGlobal, firstAyahOfPage, lastAyahOfPage, lastPageOfJuz, pageOfJuz } from "@/lib/quran/mushaf";
import { useMessages } from "@/lib/useMessages";
import { quranMsgs } from "@/messages/quran";
import { toolMsgs } from "@/messages/tools";

type Kind = ConnectScope["kind"];
/** Enough surahs for one varied round without loading everything ever memorised. */
const MAX_SURAHS = 10;

const loadAyahs = async (surah: number) => (await quran.getSurah(surah)).ayahs.map((a) => ({ g: a.g, surah, n: a.n, ar: a.ar, juz: a.juz }));

async function loadRound(scope: ConnectScope): Promise<ConnectQuestion[]> {
  let numbers: number[];
  if (scope.kind === "surah") numbers = [scope.surah];
  else if (scope.kind === "juz") {
    const first = ayahOfGlobal(firstAyahOfPage(pageOfJuz(scope.juz))).surah;
    const last = ayahOfGlobal(lastAyahOfPage(lastPageOfJuz(scope.juz))).surah;
    numbers = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  } else {
    const mine = [...new Set(scope.passages.filter((p) => p.to > p.from).map((p) => p.surah))];
    numbers = mine.sort(() => Math.random() - 0.5).slice(0, MAX_SURAHS);
  }
  const inScope = (a: QuizAyah & { juz: number }) =>
    scope.kind === "surah" || (scope.kind === "juz" ? a.juz === scope.juz : scope.passages.some((p) => p.surah === a.surah && a.n >= p.from && a.n <= p.to));
  const main = (await Promise.all(numbers.map(loadAyahs))).flat();
  // Very short surahs borrow wrong options from the surahs around them.
  const extra = main.length < 12 ? [...new Set(numbers.flatMap(neighbours))].filter((s) => !numbers.includes(s)) : [];
  const pool = [...main, ...(await Promise.all(extra.map(loadAyahs))).flat()];
  return buildRound(main.filter(inScope), pool, Math.floor(Math.random() * 2 ** 31));
}

export function ConnectQuiz() {
  const t = useMessages(toolMsgs);
  const q = useMessages(quranMsgs);
  const { prefs, data, recordMistake, logSession } = useUserData();
  const { data: surahs } = useSurahList();

  const [kind, setKind] = useState<Kind>(() => (data.passages.some((p) => p.to > p.from) ? "mine" : "surah"));
  const [surah, setSurah] = useState(prefs.focusSurah ?? 67);
  const [juz, setJuz] = useState(30);
  const [state, setState] = useState<"setup" | "loading" | "empty" | "error" | "playing" | "done">("setup");
  const [round, setRound] = useState<ConnectQuestion[]>([]);
  const [at, setAt] = useState(0);
  const [picks, setPicks] = useState<number[]>([]);
  const started = useRef(0);
  const nextButton = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  const question = round[at];
  const picked = picks[at] as number | undefined;
  const answered = picked !== undefined;
  const score = round.filter((x, i) => picks[i] === x.answer.g).length;
  const name = (s: number) => surahs?.[s - 1]?.transliteration ?? "";

  const start = async () => {
    setState("loading");
    try {
      const r = await loadRound(kind === "mine" ? { kind, passages: data.passages } : kind === "surah" ? { kind, surah } : { kind, juz });
      setRound(r);
      setAt(0);
      setPicks([]);
      started.current = Date.now();
      setState(r.length ? "playing" : "empty");
    } catch {
      setState("error");
    }
  };

  const pick = (a: QuizAyah) => {
    if (answered || !question) return;
    setPicks([...picks, a.g]);
    if (a.g !== question.answer.g) recordMistake({ kind: "ayah", surah: question.answer.surah, ayah: question.answer.n, source: "practice" }).catch(() => {});
  };
  const next = () => {
    if (at + 1 < round.length) return setAt(at + 1);
    setState("done");
    const minutes = Math.max(1, Math.round((Date.now() - started.current) / 60_000));
    logSession({ type: "read", surah: null, from: null, to: null, ayahs: 0, minutes, mode: "connect" }).catch(() => {});
  };

  // Keyboard and screen-reader users continue from the right place.
  useEffect(() => {
    if (answered) nextButton.current?.focus();
  }, [answered, at]);
  useEffect(() => {
    if (state === "playing" || state === "done") heading.current?.focus();
  }, [state, at]);

  useEffect(() => {
    if (state !== "playing" || answered) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('[role="dialog"]')) return;
      const i = ["1", "2", "3", "4"].indexOf(e.key);
      if (i >= 0) pick(question.options[i]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const reference = (a: QuizAyah) => `${name(a.surah)} ${a.surah}:${a.n}`;
  const missed = round.filter((x, i) => picks[i] !== undefined && picks[i] !== x.answer.g);

  return (
    <>
      <PageHeader title={t("cxTitle")} description={t("cxDesc")} />

      {(state === "setup" || state === "loading" || state === "empty" || state === "error") && (
        <Card className="max-w-2xl">
          <p className="mb-2 text-xs font-semibold text-ink">{t("cxScope")}</p>
          <Segmented<Kind>
            label={t("cxScope")}
            value={kind}
            onChange={(k) => {
              setKind(k);
              setState("setup");
            }}
            options={[
              { value: "mine", label: t("cxMine") },
              { value: "surah", label: q("surah") },
              { value: "juz", label: q("juz", { n: "" }).trim() },
            ]}
          />
          {kind === "surah" && (
            <Select className="mt-4" aria-label={q("surah")} value={surah} onChange={(e) => setSurah(Number(e.target.value))}>
              {(surahs ?? []).map((s) => (
                <option key={s.number} value={s.number}>
                  {s.number}. {s.transliteration}
                </option>
              ))}
            </Select>
          )}
          {kind === "juz" && (
            <Select className="mt-4" aria-label={q("juz", { n: "" }).trim()} value={juz} onChange={(e) => setJuz(Number(e.target.value))}>
              {Array.from({ length: 30 }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  {q("juz", { n: i + 1 })}
                </option>
              ))}
            </Select>
          )}
          <div className="mt-5" role="status">
            {state === "empty" && <Notice tone="warn">{t("cxNone")}</Notice>}
            {state === "error" && <Notice tone="error">{q("surahLoadError")}</Notice>}
            {state === "loading" && <Spinner label={q("loading")} />}
          </div>
          <Button className="mt-5" onClick={start} disabled={state === "loading"}>
            <Icon.Play className="h-4 w-4" /> {t("cxStart")}
          </Button>
        </Card>
      )}

      {state === "playing" && question && (
        <div className="max-w-3xl">
          <p className="mb-2 text-xs text-ink-soft">{t("cxProgress", { n: at + 1, total: round.length })}</p>
          <ProgressBar value={at + (answered ? 1 : 0)} max={round.length} label={t("cxProgress", { n: at + 1, total: round.length })} />
          <Card className="mt-5">
            <p className="text-xs text-ink-soft">{reference(question.prompt)}</p>
            <p className="quran mt-2 text-right text-ink" style={{ fontSize: prefs.arabicSize }} lang="ar">
              {question.prompt.ar}
            </p>
          </Card>
          <h2 ref={heading} tabIndex={-1} className="mb-3 mt-6 font-display text-xl text-ink outline-none">
            {t("cxAsk")}
          </h2>
          <div className="grid gap-3">
            {question.options.map((a, i) => {
              const o = opening(a.ar);
              const right = a.g === question.answer.g;
              return (
                <button
                  key={a.g}
                  type="button"
                  disabled={answered}
                  onClick={() => pick(a)}
                  className={cx(
                    "flex items-center gap-3 rounded-xl border bg-surface px-4 py-3 text-start transition",
                    !answered && "border-line hover:border-accent",
                    answered && right && "border-emerald-600 bg-emerald-700/10",
                    answered && !right && (picked === a.g ? "border-danger bg-danger/10" : "border-line opacity-50"),
                  )}
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line text-xs text-ink-soft" aria-hidden>
                    {answered && right ? <Icon.Check className="h-3.5 w-3.5" /> : answered && picked === a.g ? <Icon.X className="h-3.5 w-3.5" /> : i + 1}
                  </span>
                  <span className="quran min-w-0 flex-1 text-right text-ink" dir="rtl" lang="ar" style={{ fontSize: Math.min(prefs.arabicSize, 28) }}>
                    {o.text}
                    {o.more && " …"}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-5" role="status">
            {answered && (
              <Notice tone={picked === question.answer.g ? "info" : "warn"} title={picked === question.answer.g ? t("cxCorrect") : t("cxWrong")}>
                <span className="text-xs">{reference(question.answer)}</span>
                <span className="quran mt-1 block text-right text-ink" dir="rtl" lang="ar" style={{ fontSize: Math.min(prefs.arabicSize, 28) }}>
                  {question.answer.ar}
                </span>
              </Notice>
            )}
          </div>
          {answered && (
            <Button ref={nextButton} className="mt-4" onClick={next}>
              {at + 1 < round.length ? t("cxNext") : t("cxFinish")}
            </Button>
          )}
        </div>
      )}

      {state === "done" && (
        <Card className="max-w-2xl">
          <h2 ref={heading} tabIndex={-1} className="font-display text-2xl text-ink outline-none">
            {t("cxScore", { n: score, total: round.length })}
          </h2>
          <ProgressBar className="mt-4" value={score} max={round.length} label={t("cxScore", { n: score, total: round.length })} />
          {missed.length > 0 && (
            <>
              <p className="mb-2 mt-6 text-sm font-semibold text-ink">{t("cxMissed")}</p>
              <ul className="divide-y divide-line">
                {missed.map((x) => (
                  <li key={x.prompt.g} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="text-sm text-ink">
                      {name(x.prompt.surah)} {x.prompt.surah}:{x.prompt.n}–{x.answer.n}
                    </span>
                    <LinkButton size="sm" variant="secondary" href={`/memorize?surah=${x.prompt.surah}&from=${x.prompt.n}&to=${x.answer.n}`}>
                      {t("cxPractise")}
                    </LinkButton>
                  </li>
                ))}
              </ul>
            </>
          )}
          <Button className="mt-6" onClick={() => setState("setup")}>
            <Icon.Repeat className="h-4 w-4" /> {t("cxAgain")}
          </Button>
        </Card>
      )}
    </>
  );
}
