"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { audioUrl } from "./sources";

export interface AudioItem {
  /** Global ayah number. */
  g: number;
  /** Ayah number within the surah (for display). */
  n: number;
}

/** Plays items `from`–`to` again and again; `times` 0 means until stopped. */
export interface AudioRange {
  from: number;
  to: number;
  times: number;
}

/**
 * Plays a list of ayahs one after another with a per-ayah repeat count.
 * Audio comes from the configured CDN; failures are reported, never hidden.
 */
export function useAyahAudio(items: AudioItem[], opts: { reciter: string; repeat: number; autoAdvance: boolean; range?: AudioRange | null }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [index, setIndex] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pass, setPass] = useState(1);
  const [lap, setLap] = useState(1);
  const state = useRef({ index: null as number | null, pass: 1, lap: 1, items, opts });
  useEffect(() => {
    state.current.items = items;
    state.current.opts = opts;
  }, [items, opts]);

  const load = useCallback((i: number, p = 1) => {
    const it = state.current.items[i];
    if (!it) return;
    if (!audioRef.current) audioRef.current = new Audio();
    const a = audioRef.current;
    state.current.index = i;
    state.current.pass = p;
    setIndex(i);
    setPass(p);
    setError(null);
    setLoading(true);
    a.src = audioUrl(state.current.opts.reciter, it.g);
    a.play().catch((e: Error) => {
      if (e.name !== "AbortError") {
        setError("Recitation could not be played. Check your connection or try another reciter.");
        setPlaying(false);
        setLoading(false);
      }
    });
  }, []);

  useEffect(() => {
    if (!audioRef.current) audioRef.current = new Audio();
    const a = audioRef.current;
    a.preload = "auto";
    const onPlay = () => {
      setPlaying(true);
      setLoading(false);
    };
    const onPause = () => setPlaying(false);
    const onError = () => {
      if (!a.src) return;
      setError("Recitation could not be loaded from the audio source.");
      setPlaying(false);
      setLoading(false);
    };
    const onEnded = () => {
      const { index: i, pass: p, items: list, opts: o } = state.current;
      if (i == null) return;
      const r = o.range;
      const lastLap = !r || (r.times > 0 && state.current.lap >= r.times);
      if (p < Math.max(1, o.repeat)) load(i, p + 1);
      else if (r && i >= r.from && i < r.to) load(i + 1, 1);
      else if (r && i === r.to && !lastLap) {
        state.current.lap++;
        setLap(state.current.lap);
        load(r.from, 1);
      } else if (r && i === r.to) {
        setPlaying(false);
        state.current.index = null;
        setIndex(null);
      } else if (o.autoAdvance && i + 1 < list.length) load(i + 1, 1);
      else {
        setPlaying(false);
        state.current.index = null;
        setIndex(null);
      }
    };
    a.addEventListener("playing", onPlay);
    a.addEventListener("pause", onPause);
    a.addEventListener("error", onError);
    a.addEventListener("ended", onEnded);
    return () => {
      a.pause();
      a.removeEventListener("playing", onPlay);
      a.removeEventListener("pause", onPause);
      a.removeEventListener("error", onError);
      a.removeEventListener("ended", onEnded);
    };
  }, [load]);

  const play = useCallback(
    (i: number) => {
      state.current.lap = 1;
      setLap(1);
      load(i, 1);
    },
    [load],
  );
  const toggle = useCallback(() => {
    const a = audioRef.current;
    if (!a || state.current.index == null) return load(0, 1);
    if (a.paused) a.play().catch(() => setError("Recitation could not be played."));
    else a.pause();
  }, [load]);
  const stop = useCallback(() => {
    audioRef.current?.pause();
    state.current.index = null;
    setIndex(null);
    setPlaying(false);
  }, []);

  return { index, playing, loading, error, pass, lap, play, toggle, stop };
}
