"use client";
import { translationInfo } from "@/lib/quran/sources";
import { useMemo, useState } from "react";
import type { Ayah, TranslationId } from "@/lib/quran/types";
import { choicesFor, isSameWord, pickBlanks, tokenize } from "@/lib/practice";
import { MarkableAyah, type useMistakeMarks } from "./MarkableAyah";
import { Button, cx } from "@/components/ui";
import { Icon } from "@/components/icons";
import { AyahNumber } from "@/components/quran/AyahNumber";
import { useMessages } from "@/lib/useMessages";
import { memorizeMsgs } from "@/messages/memorize";

export interface ModeProps {
  ayahs: Ayah[];
  index: number;
  setIndex: (i: number) => void;
  translation: TranslationId;
  showTranslation: boolean;
  arabicSize: number;
  playing: number | null;
  onPlay: (i: number) => void;
  /** Report a self-assessed recall result for an ayah. */
  onResult: (ayahN: number, recalled: boolean) => void;
  results: Record<number, boolean>;
  surah: number;
  /** Session mistake marking (forgotten words / difficult ayahs). */
  marks: ReturnType<typeof useMistakeMarks>;
  marking: boolean;
  /** Record a forgotten word automatically (missing-word mode). */
  onWordMistake: (ayahN: number, wordIndex: number, word: string) => void;
}

function PlayBtn({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button onClick={onClick} className={cx("inline-flex h-8 w-8 items-center justify-center rounded-full border transition", active ? "border-accent bg-accent text-on-primary" : "border-line-strong text-ink-soft hover:border-accent hover:text-accent")} aria-label={label}>
      {active ? <Icon.Pause className="h-3.5 w-3.5" /> : <Icon.Play className="h-3.5 w-3.5" />}
    </button>
  );
}

function SelfCheck({ n, value, onResult }: { n: number; value: boolean | undefined; onResult: (n: number, ok: boolean) => void }) {
  const m = useMessages(memorizeMsgs);
  return (
    <div className="flex gap-2" role="group" aria-label={m("howDidAyahGo", { n })}>
      <Button size="sm" variant={value === true ? "primary" : "secondary"} onClick={() => onResult(n, true)} aria-pressed={value === true}>
        <Icon.Check className="h-3.5 w-3.5" /> {m("recalledIt")}
      </Button>
      <Button size="sm" variant={value === false ? "danger" : "secondary"} onClick={() => onResult(n, false)} aria-pressed={value === false}>
        {m("neededHelp")}
      </Button>
    </div>
  );
}

/* 1. Read and repeat ─────────────────────────────────────────────────────── */
export function ReadRepeat({ ayahs, index, setIndex, translation, showTranslation, arabicSize, playing, onPlay }: ModeProps) {
  const [target, setTarget] = useState(5);
  const m = useMessages(memorizeMsgs);
  const [counts, setCounts] = useState<Record<number, number>>({});
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm text-ink-soft">
        {m("repeatPre")}
        {[3, 5, 7, 10].map((n) => (
          <button key={n} onClick={() => setTarget(n)} className={cx("rounded-md border px-2.5 py-1 text-xs font-semibold", target === n ? "border-accent bg-accent-soft/50 text-ink" : "border-line")} aria-pressed={target === n}>
            ×{n}
          </button>
        ))}
        {m("repeatPost")}
      </div>
      <ol className="space-y-3">
        {ayahs.map((a, i) => {
          const c = counts[a.n] ?? 0;
          return (
            <li key={a.n} className={cx("rounded-2xl border p-5 transition", i === index ? "border-accent/60 bg-accent-soft/15" : "border-line bg-surface")} onFocus={() => setIndex(i)}>
              <div className="mb-3 flex items-center justify-between">
                <AyahNumber n={a.n} />
                <PlayBtn active={playing === i} onClick={() => onPlay(i)} label={m("playAyah", { n: a.n })} />
              </div>
              <p className="quran text-right text-ink" style={{ fontSize: arabicSize }} lang="ar">
                {a.ar}
              </p>
              {showTranslation && <p className="mt-3 text-sm leading-relaxed text-ink-soft"><span lang={translationInfo(translation).language}>{a.tr[translation]}</span></p>}
              <div className="mt-4 flex items-center gap-3">
                <Button
                  size="sm"
                  variant={c >= target ? "secondary" : "primary"}
                  onClick={() => {
                    setCounts((x) => ({ ...x, [a.n]: c + 1 }));
                    setIndex(i);
                  }}
                >
                  {m("recitedIt")}
                </Button>
                <span className="text-xs tabular-nums text-ink-soft" aria-live="polite">
                  {c} / {target} {c >= target && m("complete")}
                </span>
                <div className="flex gap-1" aria-hidden>
                  {Array.from({ length: target }).map((_, k) => (
                    <span key={k} className={cx("h-1.5 w-3 rounded-full", k < c ? "bg-accent" : "bg-surface-2")} />
                  ))}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* 2. Hide and recall ─────────────────────────────────────────────────────── */
export function HideRecall({ ayahs, translation, showTranslation, arabicSize, playing, onPlay, onResult, results, setIndex, surah, marks, marking }: ModeProps) {
  const [shown, setShown] = useState<Set<number>>(new Set());
  const m = useMessages(memorizeMsgs);
  const toggle = (n: number) => setShown((s) => {
    const x = new Set(s);
    if (x.has(n)) x.delete(n);
    else x.add(n);
    return x;
  });
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={() => setShown(new Set(ayahs.map((a) => a.n)))}>
          <Icon.Eye className="h-4 w-4" /> {m("revealAll")}
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setShown(new Set())}>
          <Icon.EyeOff className="h-4 w-4" /> {m("hideAll")}
        </Button>
        <p className="self-center text-xs text-ink-soft">{m("reciteEachReveal")}</p>
      </div>
      <ol className="space-y-3">
        {ayahs.map((a, i) => {
          const visible = shown.has(a.n);
          return (
            <li key={a.n} className="rounded-2xl border border-line bg-surface p-5">
              <div className="mb-3 flex items-center justify-between">
                <AyahNumber n={a.n} />
                <div className="flex items-center gap-2">
                  <PlayBtn active={playing === i} onClick={() => onPlay(i)} label={m("playAyah", { n: a.n })} />
                  <Button size="sm" variant="ghost" onClick={() => { toggle(a.n); setIndex(i); }} aria-pressed={visible}>
                    {visible ? <Icon.EyeOff className="h-4 w-4" /> : <Icon.Eye className="h-4 w-4" />} {visible ? m("hide") : m("reveal")}
                  </Button>
                </div>
              </div>
              {showTranslation && <p className="mb-3 text-sm leading-relaxed text-ink-soft">{m("cue")} · <span lang={translationInfo(translation).language}>{a.tr[translation]}</span></p>}
              {visible && marking ? (
                <MarkableAyah surah={surah} ayah={a.n} text={a.ar} arabicSize={arabicSize} marks={marks} marking />
              ) : (
                <button className="block w-full text-right" onClick={() => { toggle(a.n); setIndex(i); }} aria-label={visible ? m("hideAyahText", { n: a.n }) : m("revealAyahText", { n: a.n })}>
                  {visible ? (
                    <MarkableAyah surah={surah} ayah={a.n} text={a.ar} arabicSize={arabicSize} marks={marks} marking={false} />
                  ) : (
                    <p className="quran hide-recall text-ink" style={{ fontSize: arabicSize }} lang="ar" aria-hidden>
                      {a.ar}
                    </p>
                  )}
                </button>
              )}
              <div className="mt-4">
                <SelfCheck n={a.n} value={results[a.n]} onResult={onResult} />
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* 3. Ayah-by-ayah recall ─────────────────────────────────────────────────── */
export function AyahByAyah({ ayahs, index, setIndex, translation, showTranslation, arabicSize, playing, onPlay, onResult, results, surah, marks, marking }: ModeProps) {
  const a = ayahs[index];
  const [revealed, setRevealed] = useState(false);
  const [hint, setHint] = useState(0);
  const m = useMessages(memorizeMsgs);
  const words = useMemo(() => tokenize(a.ar), [a.ar]);
  const go = (i: number) => {
    setIndex(i);
    setRevealed(false);
    setHint(0);
  };
  return (
    <div className="rounded-3xl border border-line bg-surface p-6 md:p-8">
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <AyahNumber n={a.n} />
          <span className="text-sm text-ink-soft">
            {m("nOfTotal", { i: index + 1, total: ayahs.length })}
          </span>
        </div>
        <PlayBtn active={playing === index} onClick={() => onPlay(index)} label={m("playAyah", { n: a.n })} />
      </div>
      {showTranslation && <p className="mb-6 text-[15px] leading-relaxed text-ink-soft">{m("cue")} · <span lang={translationInfo(translation).language}>{a.tr[translation]}</span></p>}
      <div className="min-h-[120px] rounded-2xl border border-dashed border-line-strong p-5">
        {revealed ? (
          <MarkableAyah surah={surah} ayah={a.n} text={a.ar} arabicSize={arabicSize} marks={marks} marking={marking} className="animate-rise [animation-duration:0.5s]" />
        ) : hint > 0 ? (
          <p className="quran text-right text-ink" style={{ fontSize: arabicSize }} lang="ar">
            {words.slice(0, hint).map((w) => w.text).join(" ")} <span className="text-ink-soft">…</span>
          </p>
        ) : (
          <p className="py-6 text-center text-sm text-ink-soft">{m("reciteThisReveal")}</p>
        )}
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {!revealed && (
          <>
            <Button variant="secondary" size="sm" onClick={() => setHint((h) => Math.min(words.length, h + 1))} disabled={hint >= words.length}>
              {m("hintNext")}
            </Button>
            <Button size="sm" onClick={() => setRevealed(true)}>
              <Icon.Eye className="h-4 w-4" /> {m("reveal")}
            </Button>
          </>
        )}
        {revealed && (
          <SelfCheck
            n={a.n}
            value={results[a.n]}
            onResult={(n, ok) => {
              onResult(n, ok);
              if (index + 1 < ayahs.length) setTimeout(() => go(index + 1), 250);
            }}
          />
        )}
      </div>
      <div className="mt-6 flex items-center justify-between border-t border-line pt-4">
        <Button variant="ghost" size="sm" onClick={() => go(Math.max(0, index - 1))} disabled={index === 0}>
          <Icon.ChevronLeft className="h-4 w-4" /> {m("previous")}
        </Button>
        <div className="flex gap-1" aria-hidden>
          {ayahs.map((x, i) => (
            <span key={x.n} className={cx("h-1.5 w-4 rounded-full", results[x.n] === true ? "bg-accent" : results[x.n] === false ? "bg-danger/60" : i === index ? "bg-ink-soft" : "bg-surface-2")} />
          ))}
        </div>
        <Button variant="ghost" size="sm" onClick={() => go(Math.min(ayahs.length - 1, index + 1))} disabled={index === ayahs.length - 1}>
          {m("next")} <Icon.ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

/* 4. Missing-word practice ───────────────────────────────────────────────── */
export function MissingWords({ ayahs, index, setIndex, translation, showTranslation, arabicSize, onResult, results, onWordMistake }: ModeProps) {
  const a = ayahs[index];
  const [level, setLevel] = useState(0.25);
  const [seed, setSeed] = useState(1);
  const tokens = useMemo(() => tokenize(a.ar), [a.ar]);
  const blanks = useMemo(() => pickBlanks(tokens, level, a.g * 31 + seed), [tokens, level, a.g, seed]);
  const pool = useMemo(() => ayahs.flatMap((x) => tokenize(x.ar).filter((t) => t.isWord).map((t) => t.text)), [ayahs]);
  const [filled, setFilled] = useState<Record<number, "ok" | "miss">>({});
  const [active, setActive] = useState<number | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const m = useMessages(memorizeMsgs);
  const reset = () => {
    setFilled({});
    setActive(null);
    setMistakes(0);
  };
  const allDone = blanks.every((b) => filled[b]);
  const choices = active != null ? choicesFor(tokens[active].text, pool, a.g * 7 + active + seed) : [];

  return (
    <div className="rounded-3xl border border-line bg-surface p-6 md:p-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <AyahNumber n={a.n} />
          <span className="text-sm text-ink-soft">
            {m("nOfTotal", { i: index + 1, total: ayahs.length })}
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs text-ink-soft">
          {m("blanks")}
          {[
            [0.25, m("few")],
            [0.45, m("more")],
            [0.7, m("most")],
          ].map(([v, l]) => (
            <button key={l} onClick={() => { setLevel(v as number); reset(); }} aria-pressed={level === v} className={cx("rounded-md border px-2 py-1 font-semibold", level === v ? "border-accent bg-accent-soft/50 text-ink" : "border-line")}>
              {l}
            </button>
          ))}
          <button onClick={() => { setSeed((s) => s + 1); reset(); }} className="rounded-md border border-line px-2 py-1 font-semibold" aria-label={m("differentBlanks")}>
            <Icon.Repeat className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      {showTranslation && <p className="mb-5 text-sm leading-relaxed text-ink-soft">{m("cue")} · <span lang={translationInfo(translation).language}>{a.tr[translation]}</span></p>}
      <p className="quran text-right text-ink" style={{ fontSize: arabicSize }} lang="ar">
        {tokens.map((t) => {
          if (!blanks.includes(t.index)) return <span key={t.index}>{t.text} </span>;
          const state = filled[t.index];
          if (state)
            return (
              <span key={t.index} className={cx("rounded px-1", state === "ok" ? "text-emerald-700 dark:text-emerald-300" : "text-danger")}>
                {t.text}{" "}
              </span>
            );
          return (
            <button
              key={t.index}
              onClick={() => setActive(t.index)}
              className={cx("mx-1 inline-block min-w-[3.2em] rounded-md border-b-2 align-middle transition", active === t.index ? "border-accent bg-accent-soft/60" : "border-line-strong bg-surface-2")}
              style={{ height: arabicSize * 1.1 }}
              aria-label={m("blankAria", { n: t.index + 1 })}
            />
          );
        })}
      </p>
      {active != null && !filled[active] && (
        <div className="mt-6" role="group" aria-label={m("chooseMissing")}>
          <p className="mb-2 text-xs font-semibold text-ink-soft">{m("whichWord")}</p>
          <div className="flex flex-wrap justify-end gap-2" dir="rtl">
            {choices.map((c, i) => (
              <button
                key={i}
                onClick={() => {
                  const ok = isSameWord(c, tokens[active].text);
                  if (!ok) {
                    setMistakes((x) => x + 1);
                    onWordMistake(a.n, active, tokens[active].text);
                  }
                  setFilled((f) => ({ ...f, [active]: ok ? "ok" : "miss" }));
                  const next = blanks.find((b) => b !== active && !filled[b]);
                  setActive(next ?? null);
                }}
                className="quran rounded-xl border border-line-strong bg-surface px-4 py-1 text-2xl text-ink transition hover:border-accent hover:bg-accent-soft/40"
                lang="ar"
              >
                {c}
              </button>
            ))}
          </div>
        </div>
      )}
      {allDone && (
        <div className="mt-6 flex flex-wrap items-center gap-3 rounded-xl bg-surface-2 px-4 py-3 text-sm">
          <span className="text-ink">{mistakes === 0 ? m("allCorrect") : m.tn("toRevisit", mistakes)}</span>
          <Button
            size="sm"
            onClick={() => {
              onResult(a.n, mistakes === 0);
              reset();
              if (index + 1 < ayahs.length) setIndex(index + 1);
            }}
          >
            {index + 1 < ayahs.length ? m("nextAyah") : m("recordResult")}
          </Button>
          {results[a.n] !== undefined && <span className="text-xs text-ink-soft">{m("recorded")}</span>}
        </div>
      )}
      <p className="mt-6 text-[11px] text-ink-soft">{m("blanksNote")}</p>
    </div>
  );
}

/* 5. Sequential recall ───────────────────────────────────────────────────── */
export function Sequential({ ayahs, index, setIndex, arabicSize, playing, onPlay, onResult, results, surah, marks, marking }: ModeProps) {
  const [revealed, setRevealed] = useState(false);
  const m = useMessages(memorizeMsgs);
  const target = ayahs[index];
  const prev = index > 0 ? ayahs[index - 1] : null;
  return (
    <div className="rounded-3xl border border-line bg-surface p-6 md:p-8">
      <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-accent">{prev ? m("afterAyah", { n: prev.n }) : m("startOfPassage")}</p>
      {prev ? (
        <p className="quran text-right text-ink-soft" style={{ fontSize: arabicSize * 0.85 }} lang="ar">
          {prev.ar}
        </p>
      ) : (
        <p className="text-sm text-ink-soft">{m("reciteFirst", { n: target.n })}</p>
      )}
      <div className="my-6 flex items-center gap-3 text-ink-soft" aria-hidden>
        <span className="h-px flex-1 bg-line" />
        <Icon.ChevronLeft className="h-4 w-4 -rotate-90" />
        <span className="h-px flex-1 bg-line" />
      </div>
      <p className="mb-3 text-sm font-semibold text-ink">{m("whatNext", { n: target.n })}</p>
      <div className="min-h-[100px] rounded-2xl border border-dashed border-line-strong p-5">
        {revealed ? (
          <MarkableAyah surah={surah} ayah={target.n} text={target.ar} arabicSize={arabicSize} marks={marks} marking={marking} className="animate-rise [animation-duration:0.5s]" />
        ) : (
          <p className="py-4 text-center text-sm text-ink-soft">{m("reciteItReveal")}</p>
        )}
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {!revealed ? (
          <Button size="sm" onClick={() => setRevealed(true)}>
            <Icon.Eye className="h-4 w-4" /> {m("reveal")}
          </Button>
        ) : (
          <SelfCheck
            n={target.n}
            value={results[target.n]}
            onResult={(n, ok) => {
              onResult(n, ok);
              if (index + 1 < ayahs.length) {
                setTimeout(() => {
                  setRevealed(false);
                  setIndex(index + 1);
                }, 250);
              }
            }}
          />
        )}
        <PlayBtn active={playing === index} onClick={() => onPlay(index)} label={m("playAyah", { n: target.n })} />
        <Button variant="ghost" size="sm" onClick={() => { setRevealed(false); setIndex(0); }}>
          {m("restart")}
        </Button>
      </div>
    </div>
  );
}
