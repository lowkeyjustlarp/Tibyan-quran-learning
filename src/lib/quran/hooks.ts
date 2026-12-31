"use client";
import { useEffect, useState } from "react";
import { quran } from "./client";
import type { SurahData, SurahMeta } from "./types";

type Async<T> = { data: T | null; error: string | null; loading: boolean };

export function useSurahList(): Async<SurahMeta[]> {
  const [state, set] = useState<Async<SurahMeta[]>>({ data: null, error: null, loading: true });
  useEffect(() => {
    let alive = true;
    quran
      .listSurahs()
      .then((data) => alive && set({ data, error: null, loading: false }))
      .catch((e: Error) => alive && set({ data: null, error: e.message, loading: false }));
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

export function useSurah(n: number | null): Async<SurahData> {
  const [state, set] = useState<Async<SurahData> & { n: number | null }>({ data: null, error: null, loading: n != null, n });
  if (state.n !== n) set({ data: null, error: null, loading: n != null, n });
  useEffect(() => {
    if (n == null) return;
    let alive = true;
    quran
      .getSurah(n)
      .then((data) => alive && set({ data, error: null, loading: false, n }))
      .catch((e: Error) => alive && set({ data: null, error: e.message, loading: false, n }));
    return () => {
      alive = false;
    };
  }, [n]);
  return state.n === n ? state : { data: null, error: null, loading: true };
}
