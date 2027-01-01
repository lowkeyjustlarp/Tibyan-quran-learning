"use client";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AudioBar } from "@/components/quran/AudioBar";
import { Icon } from "@/components/icons";
import { Button, Input, PageHeader, Select, cx } from "@/components/ui";
import { MUSHAF_PAPERS, type MushafPaper } from "@/lib/data/types";
import { useUserData } from "@/lib/data/UserDataProvider";
import { isPageRead, markPages } from "@/lib/khatam";
import { prefersReducedMotion } from "@/lib/motion";
import { useSurahList } from "@/lib/quran/hooks";
import { MUSHAF_PAGES, TOTAL_AYAHS, ayahOfGlobal, clampPage, firstAyahOfPage, juzOfPage, lastAyahOfPage, pageOfGlobal, pageOfJuz, pageOfSurah, parseMushafAyah, spreadOf, surahOfPage } from "@/lib/quran/mushaf";
import { TEXT_SOURCE } from "@/lib/quran/sources";
import { useAyahAudio, type AudioRange } from "@/lib/quran/useAyahAudio";
import { useMessages } from "@/lib/useMessages";
import { mushafMsgs } from "@/messages/mushaf";
import { quranMsgs } from "@/messages/quran";
import { toolMsgs } from "@/messages/tools";
import { AyahSheet } from "./AyahSheet";
import { KhatamPanel } from "./KhatamPanel";
import { MushafOffline } from "./MushafOffline";
import { MushafPage, preloadPage } from "./MushafPage";
import { RangeDialog } from "./RangeDialog";
import { useFocusView } from "./useFocusView";
import { useReadingLog } from "./useReadingLog";

const WIDE = "(min-width: 1280px)";
const useWide = () =>
  useSyncExternalStore(
    (cb) => {
      const q = window.matchMedia(WIDE);
      q.addEventListener("change", cb);
      return () => q.removeEventListener("change", cb);
    },
    () => window.matchMedia(WIDE).matches,
    () => false,
  );

const ALL_AYAHS = Array.from({ length: TOTAL_AYAHS }, (_, i) => ({ g: i + 1, n: ayahOfGlobal(i + 1).ayah }));
const PAPER_DOT: Record<MushafPaper, string> = { cream: "#f6edd3", white: "#ffffff", green: "#cfe6c8", night: "#12161a" };

interface Turn {
  id: number;
  from: number;
  to: number;
}

export function MushafReader() {
  const params = useSearchParams();
  const m = useMessages(mushafMsgs);
  const q = useMessages(quranMsgs);
  const tool = useMessages(toolMsgs);
  const { data: surahs } = useSurahList();
  const { prefs, data, updatePrefs } = useUserData();
  const wide = useWide();

  const linked = parseMushafAyah(params.get("ayah"));
  const asked = clampPage(linked ? pageOfGlobal(linked) : Number(params.get("page") || prefs.mushaf.page));
  const [page, setPage] = useState(asked);
  const [active, setActive] = useState<number | null>(linked);
  const [sheet, setSheet] = useState<number | null>(null);
  const [turn, setTurn] = useState<Turn | null>(null);
  const [hidden, setHidden] = useState(false);
  const [written, setWritten] = useState<number | null>(null);
  const [range, setRange] = useState<AudioRange | null>(null);
  const [rangeOpen, setRangeOpen] = useState(false);
  const [focus, setFocus] = useState(false);
  const [revealed, setRevealed] = useState<Set<number>>(() => new Set());

  // A link opened while the mushaf is already on screen (quick jump) moves to its page; our own address updates do not.
  const address = params.toString();
  const [seenAddress, setSeenAddress] = useState(address);
  if (address !== seenAddress) {
    setSeenAddress(address);
    if (address !== `page=${written}`) {
      setPage(asked);
      setActive(linked);
      setTurn(null);
    }
  }

  const visible = useMemo(() => (wide ? spreadOf(page) : [page]), [wide, page]);
  const first = visible[0];
  const last = visible[visible.length - 1];

  const go = useCallback(
    (to: number) => {
      const next = clampPage(to);
      if (wide ? spreadOf(next)[0] === spreadOf(page)[0] : next === page) return;
      setPage(next);
      setTurn(prefersReducedMotion() ? null : { id: Date.now(), from: page, to: next });
    },
    [page, wide],
  );
  const step = wide ? 2 : 1;
  const forward = useCallback(() => go(first + step), [go, first, step]);
  const back = useCallback(() => go(first - step), [go, first, step]);
  const atEnd = last >= MUSHAF_PAGES;
  const atStart = first <= 1;

  useEffect(() => {
    if (!turn) return;
    const id = setTimeout(() => setTurn(null), 780);
    return () => clearTimeout(id);
  }, [turn]);

  // Keep the neighbours ready so a turning leaf already has its text.
  useEffect(() => {
    for (let p = first - step; p <= last + step; p++) if (p >= 1 && p <= MUSHAF_PAGES) preloadPage(p);
  }, [first, last, step]);

  // Remember the place, here and in the address.
  const savedPage = prefs.mushaf.page;
  const paper = prefs.mushaf.paper;
  useEffect(() => {
    const id = setTimeout(() => {
      setWritten(page);
      window.history.replaceState(null, "", `/mushaf?page=${page}`);
      if (savedPage !== page) updatePrefs({ mushaf: { page, paper } }).catch(() => {});
    }, 1200);
    return () => clearTimeout(id);
  }, [page, savedPage, paper, updatePrefs]);

  useReadingLog(visible);

  /* ── Recitation ── */
  const audio = useAyahAudio(ALL_AYAHS, { reciter: prefs.reciter, repeat: prefs.audioRepeat, autoAdvance: prefs.autoAdvanceAudio, range });
  const playing = audio.index != null ? audio.index + 1 : null;
  const [lastPlaying, setLastPlaying] = useState(playing);
  if (playing !== lastPlaying) {
    setLastPlaying(playing);
    // Follow the reciter to the next page.
    if (playing != null && !visible.includes(pageOfGlobal(playing))) go(pageOfGlobal(playing));
  }
  const leaveFocus = useCallback(() => setFocus(false), []);
  const exitRef = useFocusView(focus, leaveFocus);
  /** Any choice outside the repeated range ends the repetition. */
  const playAt = (i: number) => {
    if (range && (i < range.from || i > range.to)) setRange(null);
    audio.play(i);
  };
  const stopAudio = () => {
    setRange(null);
    audio.stop();
  };
  const playPage = () => {
    setActive(null);
    if (audio.index == null) {
      setRange(null);
      audio.play(firstAyahOfPage(first) - 1);
    } else audio.toggle();
  };
  const at = playing != null ? ayahOfGlobal(playing) : null;

  /* ── Keyboard and swipe: an Arabic book moves forward to the left ── */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (sheet != null || e.altKey || e.ctrlKey || e.metaKey || el.closest("input, textarea, select, [role=radiogroup], [role=listbox], [role=combobox], [role=dialog], [aria-haspopup]")) return;
      if (e.key === "ArrowLeft") forward();
      else if (e.key === "ArrowRight") back();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [forward, back, sheet]);
  const touch = useRef<{ x: number; y: number } | null>(null);

  /* ── Ayahs ── */
  const bookmarks = useMemo(() => new Set(data.bookmarks.map((b) => b.id)), [data.bookmarks]);
  const onAyah = useCallback(
    (g: number) => {
      if (hidden && !revealed.has(g)) return setRevealed((s) => new Set(s).add(g));
      setActive(g);
      setSheet(g);
    },
    [hidden, revealed],
  );
  const nextHidden = () => {
    for (let g = firstAyahOfPage(first); g <= lastAyahOfPage(last); g++) if (!revealed.has(g)) return g;
    return null;
  };
  const upcoming = hidden ? nextHidden() : null;

  /* ── Khatam ── */
  const khatam = prefs.khatam;
  const allRead = khatam ? visible.every((p) => isPageRead(khatam, p)) : false;
  const toggleRead = () => {
    if (!khatam) return;
    updatePrefs({ khatam: markPages(khatam, [...visible], !allRead) }).catch(() => {});
    if (!allRead && !atEnd) forward();
  };

  const [pageText, setPageText] = useState("");
  const common = { surahs, active, playing, bookmarks, hidden, revealed, onAyah };
  const sheetOf = (p: number, side?: "right" | "left", ghost = false) => <MushafPage key={`${ghost}-${side}`} {...common} page={p} side={side} ghost={ghost} />;
  const arrow = "absolute top-1/2 z-10 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-surface/90 text-ink shadow-soft backdrop-blur transition hover:border-accent hover:text-accent disabled:pointer-events-none disabled:opacity-30 md:inline-flex";

  const book = () => {
    if (!wide) {
      const next = turn && turn.to > turn.from;
      return (
        <div className="mushaf-stage relative mx-auto max-w-[620px] shadow-2xl">
          {sheetOf(turn && !next ? turn.from : page)}
          {turn && (
            <div key={turn.id} className={cx("mushaf-leaf", next ? "mushaf-leaf-one-next" : "mushaf-leaf-one-prev")} aria-hidden inert>
              {sheetOf(next ? turn.from : turn.to, undefined, true)}
            </div>
          )}
        </div>
      );
    }
    const [right, left] = spreadOf(page);
    const [fromRight, fromLeft] = turn ? spreadOf(turn.from) : [right, left];
    const next = turn && turn.to > turn.from;
    return (
      <div className="mushaf-stage relative shadow-2xl">
        {/* Right page first in reading order; placed by grid columns. */}
        <div className="grid grid-cols-2">
          <div className="col-start-2 row-start-1">{sheetOf(turn && next ? fromRight : right, "right")}</div>
          <div className="col-start-1 row-start-1">{sheetOf(turn && !next ? fromLeft : left, "left")}</div>
        </div>
        {turn && (
          <div key={turn.id} className={cx("mushaf-leaf", next ? "mushaf-leaf-next" : "mushaf-leaf-prev")} aria-hidden inert>
            {next ? sheetOf(fromLeft, "left", true) : sheetOf(fromRight, "right", true)}
            {next ? sheetOf(right, "right", true) : sheetOf(left, "left", true)}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col">
      <PageHeader title={m("title")} description={<span className="max-md:hidden">{m("desc")}</span>} />

      {/* On phones the page comes first and the controls follow it. */}
      <div className="mb-4 grid grid-cols-2 gap-3 rounded-2xl border border-line bg-surface p-3 max-md:order-1 max-md:mt-6 sm:grid-cols-[1.6fr_1fr_1fr_auto] sm:items-end">
        <label className="text-xs font-semibold text-ink">
          {q("surah")}
          <Select className="mt-1" value={surahOfPage(page)} onChange={(e) => go(pageOfSurah(Number(e.target.value)))}>
            {(surahs ?? []).map((s) => (
              <option key={s.number} value={s.number}>
                {s.number}. {s.transliteration}
              </option>
            ))}
          </Select>
        </label>
        <label className="text-xs font-semibold text-ink">
          {q("juz", { n: "" }).trim()}
          <Select className="mt-1" value={juzOfPage(page)} onChange={(e) => go(pageOfJuz(Number(e.target.value)))}>
            {Array.from({ length: 30 }, (_, i) => (
              <option key={i + 1} value={i + 1}>
                {q("juz", { n: i + 1 })}
              </option>
            ))}
          </Select>
        </label>
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (pageText) go(Number(pageText));
            setPageText("");
          }}
        >
          <label className="min-w-0 flex-1 text-xs font-semibold text-ink">
            {m("page")}
            <Input className="mt-1" inputMode="numeric" pattern="[0-9]*" placeholder={String(page)} value={pageText} onChange={(e) => setPageText(e.target.value)} />
          </label>
          <Button type="submit" variant="secondary">
            {q("go")}
          </Button>
        </form>
        <div role="radiogroup" aria-label={m("paper")} className="flex items-center justify-end gap-2 self-end pb-1.5">
          {MUSHAF_PAPERS.map((p) => (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={paper === p}
              aria-label={m(`paper_${p}`)}
              title={m(`paper_${p}`)}
              onClick={() => updatePrefs({ mushaf: { page, paper: p } }).catch(() => {})}
              className={cx("h-7 w-7 rounded-full border transition", paper === p ? "border-accent ring-2 ring-accent/50" : "border-line-strong hover:scale-110")}
              style={{ background: PAPER_DOT[p] }}
            />
          ))}
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2 max-md:order-1">
        <Button size="sm" variant="secondary" onClick={playPage}>
          {audio.playing ? <Icon.Pause className="h-3.5 w-3.5" /> : <Icon.Play className="h-3.5 w-3.5" />} {audio.playing ? q("pause") : m("play")}
        </Button>
        <Button
          size="sm"
          variant={hidden ? "primary" : "secondary"}
          aria-pressed={hidden}
          onClick={() => {
            setHidden(!hidden);
            setRevealed(new Set());
          }}
        >
          {hidden ? <Icon.EyeOff className="h-3.5 w-3.5" /> : <Icon.Eye className="h-3.5 w-3.5" />} {m("hide")}
        </Button>
        {hidden && (
          <>
            <Button size="sm" variant="secondary" disabled={upcoming == null} onClick={() => upcoming != null && setRevealed((s) => new Set(s).add(upcoming))}>
              {m("revealNext")}
            </Button>
            <Button size="sm" variant="secondary" disabled={!revealed.size} onClick={() => setRevealed(new Set())}>
              {m("hideAgain")}
            </Button>
          </>
        )}
        <Button size="sm" variant={range && audio.index != null ? "primary" : "secondary"} onClick={() => setRangeOpen(true)}>
          <Icon.Repeat className="h-3.5 w-3.5" /> {tool("range")}
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setFocus(true)}>
          <Icon.Expand className="h-3.5 w-3.5" /> {q("fullscreen")}
        </Button>
        <MushafOffline />
      </div>
      <p className="mb-4 text-xs text-ink-soft max-md:order-1">{hidden ? m("hideHint") : m("tapHint")}</p>

      <div
        className={cx("mushaf-paper mushaf-book", focus ? "mushaf-focus" : "relative -mx-2 overflow-x-clip px-0 py-1 sm:mx-0 md:px-7")}
        data-wide={wide || undefined}
        data-paper={paper}
        onTouchStart={(e) => (touch.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null)}
        onTouchEnd={(e) => {
          const s = touch.current;
          touch.current = null;
          if (!s) return;
          const dx = e.changedTouches[0].clientX - s.x;
          const dy = e.changedTouches[0].clientY - s.y;
          if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
          if (dx > 0) forward();
          else back();
        }}
      >
        {focus && (
          <div className="mushaf-focus-bar">
            <button onClick={playPage} aria-label={audio.playing ? q("pauseRecitation") : m("play")}>
              {audio.playing ? <Icon.Pause className="h-4 w-4" /> : <Icon.Play className="h-4 w-4" />}
            </button>
            <span dir="auto">{m("pageOf", { n: wide ? `${first}–${last}` : page })}</span>
            <button ref={exitRef} onClick={leaveFocus} aria-label={m("close")}>
              <Icon.X className="h-4 w-4" />
            </button>
          </div>
        )}
        {book()}
        <button className={cx(arrow, "left-0")} onClick={forward} disabled={atEnd} aria-label={m("next")} title={m("next")}>
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
        <button className={cx(arrow, "right-0")} onClick={back} disabled={atStart} aria-label={m("prev")} title={m("prev")}>
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
            <path d="M9 18l6-6-6-6" />
          </svg>
        </button>
      </div>

      {/* Physical order, like the book: forward on the left. */}
      <div className="mt-4 flex items-center justify-between gap-2" dir="ltr">
        <Button variant="secondary" onClick={forward} disabled={atEnd}>
          <span aria-hidden>←</span> <span dir="auto" className="max-sm:sr-only">{m("next")}</span>
        </Button>
        {khatam ? (
          <Button variant={allRead ? "secondary" : "primary"} onClick={toggleRead} aria-pressed={allRead}>
            <Icon.Check className="h-4 w-4" /> <span dir="auto">{allRead ? m("isRead") : m("markRead")}</span>
          </Button>
        ) : (
          <span className="text-xs text-ink-soft" dir="auto">
            {m("pageOf", { n: wide ? `${first}–${last}` : page })}
          </span>
        )}
        <Button variant="secondary" onClick={back} disabled={atStart}>
          <span dir="auto" className="max-sm:sr-only">{m("prev")}</span> <span aria-hidden>→</span>
        </Button>
      </div>

      {(audio.index != null || audio.error) && (
        <div className="sticky bottom-[72px] z-30 max-md:order-4 md:bottom-4">
        <AudioBar
          label={at ? q("audioAyah", { name: surahs?.[at.surah - 1]?.transliteration ?? "", n: at.ayah }) + (range ? ` · ${tool("rangeRound", { n: range.times ? `${audio.lap}/${range.times}` : audio.lap })}` : "") : ""}
          playing={audio.playing}
          loading={audio.loading}
          error={audio.error}
          pass={audio.pass}
          repeat={prefs.audioRepeat}
          reciter={prefs.reciter}
          onToggle={audio.toggle}
          onPrev={() => playAt(Math.max(0, (audio.index ?? 0) - 1))}
          onNext={() => playAt(Math.min(TOTAL_AYAHS - 1, (audio.index ?? -1) + 1))}
          onStop={stopAudio}
          onRepeat={(r) => updatePrefs({ audioRepeat: r }).catch(() => {})}
          onReciter={(r) => {
            stopAudio();
            updatePrefs({ reciter: r }).catch(() => {});
          }}
        />
        </div>
      )}

      <div className="max-md:order-2">
        <KhatamPanel current={page} onOpen={go} />
      </div>

      <p className="order-3 mt-8 text-center text-[11px] leading-relaxed text-ink-soft">{m("source", { text: TEXT_SOURCE.name })}</p>

      {rangeOpen &&
        createPortal(
          <RangeDialog
            start={ayahOfGlobal(active ?? firstAyahOfPage(first))}
            onClose={() => setRangeOpen(false)}
            onStart={(r) => {
              setRangeOpen(false);
              setActive(null);
              setRange(r);
              audio.play(r.from);
            }}
          />,
          document.body,
        )}

      {sheet != null &&
        createPortal(
          <AyahSheet
            g={sheet}
            playing={playing === sheet && audio.playing}
            onPlay={() => (playing === sheet ? audio.toggle() : playAt(sheet - 1))}
            onClose={() => {
              setSheet(null);
              setActive(null);
            }}
          />,
          document.body,
        )}
    </div>
  );
}
