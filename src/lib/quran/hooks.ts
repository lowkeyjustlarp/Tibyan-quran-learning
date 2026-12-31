"use client";
import { useEffect, useMemo, useState } from "react";
import { quran } from "./client";
import { isExtraTranslation, withTranslation, type ExtraTranslation, type SurahData, type SurahMeta, type TranslationId } from "./types";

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

/** A surah including the chosen translation. The Arabic never waits for the translation. */
export function useSurah(n: number | null, translation: TranslationId): Async<SurahData> {
  const base = useBaseSurah(n);
  const id = n != null && isExtraTranslation(translation) ? translation : null;
  const [extra, setExtra] = useState<{ id: string; n: number; data: ExtraTranslation | null } | null>(null);
  useEffect(() => {
    if (!id || n == null) return;
    let alive = true;
    quran
      .getTranslation(id, n)
      .catch(() => null)
      .then((data) => alive && setExtra({ id, n, data }));
    return () => {
      alive = false;
    };
  }, [id, n]);
  const data = useMemo(() => (base.data && id && extra?.id === id && extra.n === n ? withTranslation(base.data, id, extra.data) : base.data), [base.data, id, n, extra]);
  return { ...base, data };
}

function useBaseSurah(n: number | null): Async<SurahData> {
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
