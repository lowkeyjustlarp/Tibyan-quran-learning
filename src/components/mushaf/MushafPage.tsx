"use client";
import { memo, useEffect, useState } from "react";
import { quran } from "@/lib/quran/client";
import { arabicDigits, ayahEnd, globalAyah, juzOfPage, surahOfPage, type MushafLine } from "@/lib/quran/mushaf";
import type { SurahMeta } from "@/lib/quran/types";
import { cx } from "@/lib/cx";
import { useMessages } from "@/lib/useMessages";
import { mushafMsgs } from "@/messages/mushaf";
import { quranMsgs } from "@/messages/quran";

/** Width of the text block in em (see mushaf.css). */
const BLOCK = 17.15;
/** Lines naturally shorter than this are centred, as in print, instead of stretched. */
const SHORT = 9.5;

interface Fit {
  scale: number;
  center: boolean;
}
interface Loaded {
  lines: MushafLine[];
  fits: (Fit | null)[];
}

const loaded = new Map<number, Loaded>();
let canvas: CanvasRenderingContext2D | null = null;

/** Measures each line once, so that it fills the page exactly whatever the screen size. */
async function load(page: number): Promise<Loaded> {
  const hit = loaded.get(page);
  if (hit) return hit;
  const lines = await quran.getMushafPage(page);
  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-amiri-quran") || "serif";
  // The sample needs a space: it lives in another file of the font than the letters, and both must be there before measuring.
  await document.fonts.load(`100px ${family.split(",")[0]}`, "بسم ١").catch(() => {});
  canvas ??= document.createElement("canvas").getContext("2d");
  if (canvas) {
    canvas.font = `100px ${family}`;
    canvas.direction = "rtl";
  }
  const fits = lines.map((l) => {
    if (l.t || !canvas) return null;
    // Ayah numbers and words with a pause mark are separate boxes on the page, so they are measured separately too.
    const pieces = [""];
    for (const [n, words, end] of l.runs) {
      for (const w of words) {
        if (w.includes(" ")) pieces.push(w, " ");
        else pieces[pieces.length - 1] += `${w} `;
      }
      if (end) pieces.push(ayahEnd(n), " ");
    }
    pieces[pieces.length - 1] = pieces[pieces.length - 1].replace(/ $/, "");
    const ctx = canvas;
    const width = pieces.reduce((sum, t) => sum + ctx.measureText(t).width, 0) / 100;
    // The two opening pages are centred throughout.
    return page <= 2 || width < SHORT ? { center: true, scale: 1 } : { center: false, scale: Math.min(1.08, BLOCK / width) };
  });
  const result = { lines, fits };
  loaded.set(page, result);
  return result;
}

/** Fetches and measures a page ahead of time. */
export const preloadPage = (page: number) => void load(page).catch(() => {});

interface Props {
  page: number;
  surahs: SurahMeta[] | null;
  side?: "right" | "left";
  /** Global numbers of the ayahs to highlight. */
  active?: number | null;
  playing?: number | null;
  bookmarks?: Set<string>;
  /** Memorisation mode: ayahs are blurred unless revealed. */
  hidden?: boolean;
  revealed?: Set<number>;
  onAyah?: (g: number) => void;
  /** A copy used only while a leaf turns. */
  ghost?: boolean;
}

const Star = () => (
  <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
    <path d="M20 3l4.7 4.6h6.7v6.7L36 20l-4.6 4.7v6.7h-6.7L20 36l-4.7-4.6H8.6v-6.7L4 20l4.6-4.7V8.6h6.7z" />
    <circle cx="20" cy="20" r="5" fill="currentColor" />
  </svg>
);

export const MushafPage = memo(function MushafPage({ page, surahs, side, active, playing, bookmarks, hidden, revealed, onAyah, ghost }: Props) {
  const m = useMessages(mushafMsgs);
  const q = useMessages(quranMsgs);
  const [state, setState] = useState<{ page: number; data: Loaded | null; failed: boolean }>(() => ({ page, data: loaded.get(page) ?? null, failed: false }));
  const [attempt, setAttempt] = useState(0);
  if (state.page !== page) setState({ page, data: loaded.get(page) ?? null, failed: false });
  useEffect(() => {
    let alive = true;
    load(page)
      .then((data) => alive && setState((s) => (s.page === page && s.data === data ? s : { page, data, failed: false })))
      .catch(() => alive && setState({ page, data: null, failed: true }));
    return () => {
      alive = false;
    };
  }, [page, attempt]);

  const data = state.page === page ? state.data : null;
  const nameOf = (s: number) => surahs?.[s - 1]?.nameArabic ?? "";

  return (
    <section className={cx("mushaf-sheet", side && `mushaf-${side}`)} aria-label={ghost ? undefined : m("pageOf", { n: page })} aria-hidden={ghost || undefined} aria-busy={!data && !state.failed} data-page={ghost ? undefined : page}>
      <div>
        <div className="mushaf-band">
          <div className="mushaf-inner">
            <div className="mushaf-strip arabic" lang="ar" aria-hidden>
              <span>الجزء {arabicDigits(juzOfPage(page))}</span>
              <span>{nameOf(surahOfPage(page))}</span>
            </div>
            <div className={cx("quran mushaf-lines", page <= 2 && "mushaf-opening")} lang="ar" style={{ opacity: data || state.failed ? 1 : 0 }}>
              {state.failed && (
                <div className="px-4 text-center font-sans text-sm" lang={q.lang}>
                  <p>{m("loadError")}</p>
                  <button className="mt-3 rounded-full border border-current px-4 py-1.5 font-semibold" onClick={() => setAttempt((n) => n + 1)}>
                    {m("retry")}
                  </button>
                </div>
              )}
              {data?.lines.map((l, i) => {
                if (l.t === "surah")
                  return (
                    <div key={i} className="mushaf-title">
                      <div>
                        <Star />
                        <p>{nameOf(l.s)}</p>
                        <Star />
                      </div>
                    </div>
                  );
                if (l.t === "basmala")
                  return (
                    <p key={i} className="mushaf-line" data-center>
                      {l.text}
                    </p>
                  );
                const fit = data.fits[i];
                const scale = fit?.scale ?? 1;
                return (
                  <p key={i} className="mushaf-line" data-center={fit?.center || undefined} style={scale !== 1 ? { width: `${100 / scale}%`, marginInlineEnd: `${100 - 100 / scale}%`, transform: `scaleX(${scale})` } : undefined}>
                    {l.runs.map(([n, words, end], r) => {
                      const g = globalAyah(l.s, n);
                      const covered = Boolean(hidden && !revealed?.has(g));
                      const key = `${l.s}:${n}`;
                      return (
                        <span key={n}>
                          {r > 0 && " "}
                          {words.length > 0 && (
                            <span className="mushaf-run" data-on={active === g || playing === g || undefined} data-hidden={covered || undefined} aria-hidden={covered || undefined} onClick={onAyah && (() => onAyah(g))}>
                              {words.map((w, k) => (
                                <span key={k}>
                                  {k > 0 && " "}
                                  {w.includes(" ") ? <span className="mushaf-word">{w}</span> : w}
                                </span>
                              ))}
                            </span>
                          )}
                          {end === 1 && (
                            <>
                              {words.length > 0 && " "}
                              <button type="button" className="mushaf-end" data-saved={bookmarks?.has(key) || undefined} tabIndex={ghost ? -1 : undefined} aria-label={q("ayahRef", { ref: key })} onClick={onAyah && (() => onAyah(g))}>
                                {ayahEnd(n)}
                              </button>
                            </>
                          )}
                        </span>
                      );
                    })}
                  </p>
                );
              })}
            </div>
            <div className="mushaf-strip mushaf-strip-foot arabic" lang="ar" aria-hidden>
              <span>{arabicDigits(page)}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
});
