import "server-only";
import type { WordLang } from "@/lib/languages";
import { TAFSIRS, WORDS_SOURCE } from "@/lib/quran/sources";
import type { SurahMeta } from "@/lib/quran/types";
import surahList from "../../../public/quran-data/surahs.json";

/** Server-side fetchers for remote, named content sources. Results are cached by Next's fetch cache. */

const AYAH_COUNTS: number[] = (surahList as SurahMeta[]).map((s) => s.ayahCount);

export function parseKey(key: string | null): { surah: number; ayah: number } | null {
  const m = key?.match(/^(\d{1,3}):(\d{1,3})$/);
  if (!m) return null;
  const surah = Number(m[1]);
  const ayah = Number(m[2]);
  if (surah < 1 || surah > 114 || ayah < 1 || ayah > AYAH_COUNTS[surah - 1]) return null;
  return { surah, ayah };
}

async function fetchWithTimeout(url: string, ms = 8000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { signal: ctrl.signal, next: { revalidate: 60 * 60 * 24 * 7 }, headers: { Accept: "application/json" } });
  } finally {
    clearTimeout(t);
  }
}

/** Strips HTML to plain paragraphs. Output is rendered as text, never as HTML. */
export function htmlToParagraphs(html: string): string[] {
  const text = html
    .replace(/<\s*(br|\/p|\/h\d|\/div|\/li)\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
  return text
    .split(/\n+/)
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

export async function getWords(key: string, lang: WordLang) {
  const url = `https://api.quran.com/api/v4/verses/by_key/${key}?words=true&word_fields=text_uthmani&language=${lang}`;
  const res = await fetchWithTimeout(url);
  if (!res.ok) throw new Error(`Word-by-word source returned ${res.status}`);
  const json = (await res.json()) as {
    verse?: { words?: { position: number; char_type_name: string; text_uthmani?: string; text?: string; translation?: { text?: string }; transliteration?: { text?: string } }[] };
  };
  const words = (json.verse?.words ?? [])
    .filter((w) => w.char_type_name === "word")
    .map((w) => ({
      position: w.position,
      arabic: w.text_uthmani ?? w.text ?? "",
      transliteration: w.transliteration?.text ?? null,
      meaning: w.translation?.text ?? null,
    }));
  if (!words.length) throw new Error("No word-by-word data for this ayah.");
  return { key, words, source: { name: WORDS_SOURCE.name, url: WORDS_SOURCE.url } };
}

export async function getTafsir(key: string, tafsirId: string) {
  const info = TAFSIRS.find((t) => t.id === tafsirId);
  if (!info) throw new Error("Unknown tafsir.");
  const base = { key, tafsirId: info.id, name: info.name, author: info.author, language: info.language, provider: info.provider === "quran.com" ? "Quran.com API (Quran Foundation)" : "AlQuran Cloud API" };
  if (info.provider === "quran.com") {
    const res = await fetchWithTimeout(`https://api.quran.com/api/v4/tafsirs/${info.remoteId}/by_ayah/${key}`);
    if (!res.ok) throw new Error(`Tafsir source returned ${res.status}`);
    const json = (await res.json()) as { tafsir?: { text?: string; verses?: Record<string, unknown> } };
    const paragraphs = htmlToParagraphs(json.tafsir?.text ?? "");
    if (!paragraphs.length) throw new Error("This tafsir has no commentary for this ayah.");
    return { ...base, covers: Object.keys(json.tafsir?.verses ?? { [key]: 1 }), paragraphs };
  }
  const res = await fetchWithTimeout(`https://api.alquran.cloud/v1/ayah/${key}/${info.remoteId}`);
  if (!res.ok) throw new Error(`Tafsir source returned ${res.status}`);
  const json = (await res.json()) as { data?: { text?: string } };
  const paragraphs = htmlToParagraphs(json.data?.text ?? "");
  if (!paragraphs.length) throw new Error("This tafsir has no commentary for this ayah.");
  return { ...base, covers: [key], paragraphs };
}
