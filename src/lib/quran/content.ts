"use client";
import type { WordLang } from "@/lib/languages";
/** Client for TIBYAN's content proxy routes (word-by-word and tafsir). */

export interface WordInfo {
  position: number;
  arabic: string;
  transliteration: string | null;
  meaning: string | null;
}

export interface WordsResponse {
  key: string;
  words: WordInfo[];
  source: { name: string; url: string };
}

export interface TafsirResponse {
  key: string;
  tafsirId: string;
  name: string;
  author: string;
  language: string;
  provider: string;
  /** Ayahs this commentary block covers (some tafsirs group ayahs). */
  covers: string[];
  paragraphs: string[];
}

async function getJSON<T>(url: string): Promise<T> {
  const res = await fetch(url);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((body as { error?: string }).error ?? `Request failed (${res.status})`);
  return body as T;
}

const memo = new Map<string, Promise<unknown>>();
function cached<T>(key: string, fn: () => Promise<T>): Promise<T> {
  if (!memo.has(key)) {
    const p = fn();
    p.catch(() => memo.delete(key));
    memo.set(key, p);
  }
  return memo.get(key) as Promise<T>;
}

export const fetchWords = (key: string, lang: WordLang) =>
  cached(`w:${key}:${lang}`, () => getJSON<WordsResponse>(`/api/content/words?key=${encodeURIComponent(key)}&lang=${lang}`));

export const fetchTafsir = (key: string, tafsirId: string) =>
  cached(`t:${key}:${tafsirId}`, () => getJSON<TafsirResponse>(`/api/content/tafsir?key=${encodeURIComponent(key)}&id=${encodeURIComponent(tafsirId)}`));
