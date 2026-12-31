"use client";
import { useEffect, useRef, useState } from "react";
import type { SurahData, TranslationId } from "@/lib/quran/types";
import { TEXT_SOURCE, translationInfo } from "@/lib/quran/sources";
import { AmbientDust } from "@/components/AmbientDust";
import { Icon } from "@/components/icons";
import { cx } from "@/lib/cx";
import { AyahNumber } from "./AyahNumber";
import { useMessages } from "@/lib/useMessages";
import { quranMsgs } from "@/messages/quran";

interface Audio {
  index: number | null;
  playing: boolean;
  loading: boolean;
  error: string | null;
  play(i: number): void;
  toggle(): void;
  stop(): void;
}

/**
 * Full-screen, distraction-free reading: one ayah at a time, large, over a
 * slow ambient scene. Follows the recitation when it plays.
 * Keys: ← / → previous / next, Space play/pause, T translation, Esc close.
 */
export function CinemaMode({ surah, start, translation, audio, onClose }: { surah: SurahData; start: number; translation: TranslationId; audio: Audio; onClose: () => void }) {
  const [index, setIndex] = useState(start);
  const [showTr, setShowTr] = useState(true);
  const closeRef = useRef<HTMLButtonElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const shown = audio.index ?? index;
  const ayah = surah.ayahs[shown];
  const t = translationInfo(translation);
  const m = useMessages(quranMsgs);

  // Follow the reciter.
  const [lastAudio, setLastAudio] = useState(audio.index);
  if (audio.index !== lastAudio) {
    setLastAudio(audio.index);
    if (audio.index != null) setIndex(audio.index);
  }

  const go = (i: number) => {
    const n = Math.max(0, Math.min(surah.ayahs.length - 1, i));
    setIndex(n);
    if (audio.index != null) audio.play(n);
  };

  useEffect(() => {
    const prevFocus = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = prevOverflow;
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      prevFocus?.focus();
    };
  }, []);

  useEffect(() => {
    const rtl = document.documentElement.dir === "rtl";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      // In right-to-left languages the reading direction (and arrow meaning) flips.
      else if (e.key === "ArrowDown" || e.key === (rtl ? "ArrowLeft" : "ArrowRight")) go(shown + 1);
      else if (e.key === "ArrowUp" || e.key === (rtl ? "ArrowRight" : "ArrowLeft")) go(shown - 1);
      else if (e.key === " ") {
        e.preventDefault();
        if (audio.index == null) audio.play(shown);
        else audio.toggle();
      } else if (e.key.toLowerCase() === "t") setShowTr((v) => !v);
      else return;
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const fullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else rootRef.current?.requestFullscreen?.().catch(() => {});
  };

  const btn = "inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/10 text-ivory/80 transition hover:border-gold/60 hover:text-gold";
  const len = ayah.ar.length;
  const size = len > 600 ? "clamp(1.3rem,2.6vw,2.1rem)" : len > 300 ? "clamp(1.6rem,3.4vw,2.8rem)" : len > 120 ? "clamp(1.9rem,4.4vw,3.6rem)" : "clamp(2.3rem,6vw,4.8rem)";

  return (
    <div ref={rootRef} role="dialog" aria-modal="true" aria-label={m("cinemaAria", { name: surah.transliteration })} className="fixed inset-0 z-[90] flex flex-col overflow-hidden bg-forest-950 text-ivory">
      {/* Ambient layers */}
      <div className="pattern-girih animate-drift pointer-events-none absolute -inset-[20%] opacity-[0.07]" aria-hidden />
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[90vmin] w-[90vmin] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgb(var(--glow-rgb)/0.16),transparent_62%)]" aria-hidden />
      <AmbientDust className="pointer-events-none absolute inset-0 h-full w-full" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgba(0,0,0,0.75)_100%)]" aria-hidden />
      <div className="grain pointer-events-none absolute inset-0 overflow-hidden" aria-hidden />

      {/* Top bar */}
      <header className="relative z-10 flex items-center justify-between gap-4 px-5 py-4 md:px-8">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.35em] text-gold/70">{m("cinema")}</p>
          <p className="truncate font-display text-lg">
            {surah.transliteration} <span className="arabic text-gold">{surah.nameArabic}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button className={btn} onClick={fullscreen} aria-label={m("toggleFullscreen")} title={m("fullscreen")}>
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
            </svg>
          </button>
          <button ref={closeRef} className={btn} onClick={onClose} aria-label={m("closeCinema")}>
            <Icon.X className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* The ayah */}
      <main className="relative z-10 flex flex-1 flex-col items-center justify-center overflow-y-auto px-6 py-6 text-center md:px-16">
        {surah.basmala && shown === 0 && (
          <p className="quran mb-6 text-gold/70" style={{ fontSize: "clamp(1.2rem,2.5vw,1.9rem)" }} lang="ar">
            {surah.basmala}
          </p>
        )}
        <div key={shown} className="cinema-in flex max-w-5xl flex-col items-center">
          <AyahNumber n={ayah.n} className="mb-6 h-12 w-12 text-sm text-gold" />
          <p className="quran text-ivory [text-shadow:0_0_40px_rgb(var(--glow-rgb)/0.25)]" style={{ fontSize: size, lineHeight: 2.1 }} lang="ar">
            {ayah.ar}
          </p>
          {showTr && (
            <p className="mt-8 max-w-3xl font-display text-[clamp(1rem,1.6vw,1.35rem)] font-light italic leading-relaxed text-ivory/75" lang={t.language}>
              “{ayah.tr[translation]}”
            </p>
          )}
          <p className="mt-4 text-[11px] text-ivory/40">
            {m("quranRef", { ref: `${surah.number}:${ayah.n}` })} · {TEXT_SOURCE.name}
            {showTr && ` · ${t.name}`}
          </p>
        </div>
      </main>

      {/* Controls */}
      <footer className="relative z-10 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2 md:px-8">
        <div className="mx-auto mb-4 h-[3px] max-w-3xl overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label={m("position")} aria-valuemin={1} aria-valuemax={surah.ayahCount} aria-valuenow={ayah.n}>
          <div className="h-full bg-gradient-to-r from-gold-deep to-gold transition-[width] duration-700" style={{ width: `${((shown + 1) / surah.ayahs.length) * 100}%` }} />
        </div>
        <div className="flex items-center justify-center gap-3">
          <button className={btn} onClick={() => go(shown - 1)} disabled={shown === 0} aria-label={m("prevAyah")}>
            <Icon.ChevronLeft className="h-5 w-5" />
          </button>
          <button
            className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-gold text-forest-950 shadow-[0_10px_40px_-10px_rgb(var(--glow-rgb)/0.9)] transition hover:bg-[var(--glow-hover)]"
            onClick={() => (audio.index == null ? audio.play(shown) : audio.toggle())}
            aria-label={audio.playing ? m("pauseRecitation") : m("playRecitation")}
          >
            {audio.loading ? <span className="h-5 w-5 animate-spin rounded-full border-2 border-forest-950/30 border-t-forest-950" /> : audio.playing ? <Icon.Pause className="h-5 w-5" /> : <Icon.Play className="h-5 w-5" />}
          </button>
          <button className={btn} onClick={() => go(shown + 1)} disabled={shown === surah.ayahs.length - 1} aria-label={m("nextAyah")}>
            <Icon.ChevronRight className="h-5 w-5" />
          </button>
          <button className={cx(btn, "ms-2 w-auto px-4 text-xs font-semibold", showTr && "border-gold/50 text-gold")} onClick={() => setShowTr((v) => !v)} aria-pressed={showTr}>
            {m("translation")}
          </button>
        </div>
        <p className="mt-3 text-center text-[11px] text-ivory/35">
          {audio.error ?? m("keysHint")}
        </p>
      </footer>
    </div>
  );
}
