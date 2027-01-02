"use client";
import { Slider, Switch } from "@/components/controls";
import { use, useEffect, useMemo, useRef, useState } from "react";
import { notFound } from "next/navigation";
import { useSurah } from "@/lib/quran/hooks";
import { useAyahAudio } from "@/lib/quran/useAyahAudio";
import { TEXT_SOURCE, translationInfo, translationsFor } from "@/lib/quran/sources";
import type { TranslationId } from "@/lib/quran/types";
import { useUserData } from "@/lib/data/UserDataProvider";
import { AyahView } from "@/components/quran/AyahView";
import { AudioBar } from "@/components/quran/AudioBar";
import { CinemaMode } from "@/components/quran/CinemaMode";
import { Button, Input, LinkButton, Notice, Select, Spinner } from "@/components/ui";
import { Icon } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { useMessages } from "@/lib/useMessages";
import { mushafMsgs } from "@/messages/mushaf";
import { quranMsgs } from "@/messages/quran";
import { DownloadSurahButton } from "@/components/offline/DownloadSurahButton";

export default function SurahPage({ params }: { params: Promise<{ surah: string }> }) {
  const { surah: raw } = use(params);
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > 114) notFound();
  const { prefs, data, updatePrefs, toggleBookmark, logSession } = useUserData();
  const toast = useToast();
  const m = useMessages(quranMsgs);
  const mushaf = useMessages(mushafMsgs);
  const [translation, setTranslation] = useState<TranslationId>(prefs.translation);
  const { data: surah, error, loading } = useSurah(n, translation);
  /** Changes only with the surah, not when a translation finishes loading. */
  const loadedSurah = surah?.number ?? null;
  const [jump, setJump] = useState("");
  const [hashAyah, setHashAyah] = useState<number | null>(null);
  const [cinema, setCinema] = useState<number | null>(null);

  const items = useMemo(() => surah?.ayahs.map((a) => ({ g: a.g, n: a.n })) ?? [], [surah]);
  const audio = useAyahAudio(items, { reciter: prefs.reciter, repeat: prefs.audioRepeat, autoAdvance: prefs.autoAdvanceAudio });
  const bookmarks = useMemo(() => new Set(data.bookmarks.map((b) => b.id)), [data.bookmarks]);

  // Scroll to #ayah-N once the text is loaded.
  useEffect(() => {
    if (!loadedSurah) return;
    const m = window.location.hash.match(/ayah-(\d+)/);
    if (m) {
      const a = Number(m[1]);
      // The URL hash is only available in the browser after the text loads.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setHashAyah(a);
      requestAnimationFrame(() => document.getElementById(`ayah-${a}`)?.scrollIntoView({ behavior: "smooth", block: "center" }));
    }
  }, [loadedSurah]);

  // Follow the reciter.
  useEffect(() => {
    if (audio.index != null && surah) document.getElementById(`ayah-${surah.ayahs[audio.index].n}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [audio.index, surah]);

  // Record a reading session from what was actually on screen, for real stats.
  const seen = useRef<Set<number>>(new Set());
  const started = useRef(0);
  const logRef = useRef(logSession);
  useEffect(() => {
    logRef.current = logSession;
  }, [logSession]);
  useEffect(() => {
    if (!loadedSurah) return;
    started.current = Date.now();
    seen.current = new Set();
    const io = new IntersectionObserver((entries) => entries.forEach((e) => e.isIntersecting && seen.current.add(Number((e.target as HTMLElement).id.replace("ayah-", "")))), { threshold: 0.6 });
    document.querySelectorAll("[id^='ayah-']").forEach((el) => io.observe(el));
    const flush = () => {
      const secs = (Date.now() - started.current) / 1000;
      if (secs < 30 || seen.current.size === 0) return;
      const nums = [...seen.current];
      logRef.current({ type: "read", surah: loadedSurah, from: Math.min(...nums), to: Math.max(...nums), ayahs: nums.length, minutes: Math.max(1, Math.round(secs / 60)), mode: null }).catch(() => {});
      started.current = Date.now();
      seen.current = new Set();
    };
    const onHide = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("visibilitychange", onHide);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onHide);
      flush();
    };
  }, [loadedSurah]);

  if (error) return <Notice tone="error" title={m("surahLoadError")}>{error}</Notice>;
  if (loading || !surah) return <Spinner label={m("loadingSurah")} />;

  const t = translationInfo(translation);
  const jumpTo = () => {
    const a = Number(jump);
    if (!Number.isInteger(a) || a < 1 || a > surah.ayahCount) return toast(m("jumpError", { max: surah.ayahCount }), "error");
    setHashAyah(a);
    document.getElementById(`ayah-${a}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <div className="mx-auto max-w-3xl">
      {/* Surah header */}
      <header className="grain relative mb-8 overflow-hidden rounded-3xl bg-forest-950 px-6 py-10 text-center text-ivory md:py-14">
        <div className="pattern-girih pointer-events-none absolute inset-0 opacity-[0.14]" aria-hidden />
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgb(var(--glow-rgb)/0.25),transparent_65%)]" aria-hidden />
        <div className="relative">
          <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-gold/80">
            {m("surahN", { n: surah.number })} · {surah.revelationType === "Meccan" ? m("meccan") : m("medinan")} · {m.tn("ayahCount", surah.ayahCount)}
          </p>
          <p className="arabic animate-rise mt-8 text-5xl leading-[1.4] text-gold md:text-6xl" lang="ar">
            {surah.nameArabic}
          </p>
          <h1 className="mt-4 font-display text-3xl font-light">{surah.transliteration}</h1>
          <p className="mt-1 text-sm text-ivory/60">{surah.translation}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button variant="gold" size="sm" onClick={() => (audio.index == null ? audio.play(0) : audio.toggle())}>
              {audio.playing ? <Icon.Pause className="h-3.5 w-3.5" /> : <Icon.Play className="h-3.5 w-3.5" />} {audio.playing ? m("pause") : m("playSurah")}
            </Button>
            <Button size="sm" variant="secondary" className="border-gold/40! bg-transparent text-gold! hover:bg-white/5" onClick={() => setCinema(audio.index ?? 0)}>
              <Icon.Eye className="h-3.5 w-3.5" /> {m("cinema")}
            </Button>
            <LinkButton href={`/mushaf?ayah=${surah.number}:1`} size="sm" variant="secondary" className="border-ivory/20 bg-transparent text-ivory hover:bg-white/5">
              <Icon.Mushaf className="h-3.5 w-3.5" /> {mushaf("title")}
            </LinkButton>
            <LinkButton href={`/memorize?surah=${surah.number}&from=1&to=${Math.min(surah.ayahCount, 5)}`} size="sm" variant="secondary" className="border-ivory/20 bg-transparent text-ivory hover:bg-white/5">
              <Icon.Brain className="h-3.5 w-3.5" /> {m("memorise")}
            </LinkButton>
            <DownloadSurahButton translation={translation} surah={surah.number} ayahCount={surah.ayahCount} tone="dark" />
          </div>
        </div>
      </header>

      {/* Reading controls */}
      <div className="mb-4 grid gap-3 rounded-2xl border border-line bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-xs font-semibold text-ink">
          {m("translation")}
          <Select
            className="mt-1"
            value={translation}
            onChange={(e) => {
              const v = e.target.value as TranslationId;
              setTranslation(v);
              updatePrefs({ translation: v }).catch(() => {});
            }}
          >
            {translationsFor(m.lang).map((x) => (
              <option key={x.id} value={x.id}>
                {x.name} ({x.languageName})
              </option>
            ))}
          </Select>
        </label>
        <div className="text-xs font-semibold text-ink">
          {m("arabicSize", { px: prefs.arabicSize })}
          <Slider className="-mt-3" aria-label={m("arabicSize", { px: prefs.arabicSize })} min={22} max={48} step={2} value={prefs.arabicSize} format={(v) => `${v}px`} onChange={(v) => updatePrefs({ arabicSize: v }).catch(() => {})} />
        </div>
        <Switch className="self-end pb-2" checked={prefs.showTransliteration} onChange={(v) => updatePrefs({ showTransliteration: v }).catch(() => {})} label={<span className="text-xs">{m("showTranslit")}</span>} />
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            jumpTo();
          }}
        >
          <label className="flex-1 text-xs font-semibold text-ink">
            {m("goToAyah")}
            <Input className="mt-1" type="number" min={1} max={surah.ayahCount} value={jump} onChange={(e) => setJump(e.target.value)} />
          </label>
          <Button type="submit" variant="secondary">
            {m("go")}
          </Button>
        </form>
      </div>
      <p className="mb-6 text-[11px] text-ink-soft">
        {m("sourceNote", { text: TEXT_SOURCE.name, name: t.name, translator: t.translator })}
      </p>

      {surah.basmala && (
        <p className="quran mb-4 text-center text-ink" style={{ fontSize: prefs.arabicSize }} lang="ar" aria-label={m("basmala")}>
          {surah.basmala}
        </p>
      )}

      <div>
        {surah.ayahs.map((a, i) => (
          <AyahView
            key={a.n}
            surah={surah}
            ayah={a}
            translation={translation}
            arabicSize={prefs.arabicSize}
            showTransliteration={prefs.showTransliteration}
            bookmarked={bookmarks.has(`${surah.number}:${a.n}`)}
            playing={audio.index === i && audio.playing}
            highlighted={hashAyah === a.n}
            onPlay={() => (audio.index === i ? audio.toggle() : audio.play(i))}
            onBookmark={async () => {
              try {
                const on = await toggleBookmark(surah.number, a.n);
                toast(on ? m("savedRef", { ref: `${surah.number}:${a.n}` }) : m("removedRef", { ref: `${surah.number}:${a.n}` }));
              } catch {}
            }}
          />
        ))}
      </div>

      <nav className="mt-10 flex justify-between gap-3" aria-label={m("surahNav")}>
        {surah.number > 1 ? (
          <LinkButton href={`/quran/${surah.number - 1}`} variant="secondary">
            <Icon.ChevronLeft className="h-4 w-4" /> {m("prevSurah")}
          </LinkButton>
        ) : (
          <span />
        )}
        {surah.number < 114 && (
          <LinkButton href={`/quran/${surah.number + 1}`} variant="secondary">
            {m("nextSurah")} <Icon.ChevronRight className="h-4 w-4" />
          </LinkButton>
        )}
      </nav>

      {cinema !== null && <CinemaMode surah={surah} start={cinema} translation={translation} audio={audio} onClose={() => setCinema(null)} />}

      <AudioBar
        label={audio.index != null ? m("audioAyah", { name: surah.transliteration, n: surah.ayahs[audio.index].n }) : m("audioReady", { name: surah.transliteration })}
        playing={audio.playing}
        loading={audio.loading}
        error={audio.error}
        pass={audio.pass}
        repeat={prefs.audioRepeat}
        reciter={prefs.reciter}
        onToggle={audio.toggle}
        onPrev={() => audio.play(Math.max(0, (audio.index ?? 0) - 1))}
        onNext={() => audio.play(Math.min(surah.ayahs.length - 1, (audio.index ?? -1) + 1))}
        onStop={audio.stop}
        onRepeat={(r) => updatePrefs({ audioRepeat: r }).catch(() => {})}
        onReciter={(r) => {
          audio.stop();
          updatePrefs({ reciter: r }).catch(() => {});
        }}
      />
    </div>
  );
}
