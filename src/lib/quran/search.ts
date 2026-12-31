import type { SearchRow, SurahMeta } from "./types";

const ARABIC_RE = /[\u0600-\u06FF]/;
const HARAKAT_RE = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

export const hasArabic = (s: string) => ARABIC_RE.test(s);

/** Normalises Arabic for matching only (never for display). */
export function normalizeArabic(s: string): string {
  return s
    .replace(HARAKAT_RE, "")
    .replace(/[\u0622\u0623\u0625\u0671]/g, "\u0627")
    .replace(/\u0649/g, "\u064A")
    .replace(/\u0629/g, "\u0647")
    .replace(/\u0624/g, "\u0648")
    .replace(/\u0626/g, "\u064A")
    .replace(/[^\u0621-\u064A\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Loose Latin normaliser so "Al-Faatiha", "fatihah" and "Fatiha" match. */
export function normalizeLatin(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .replace(/(.)\1+/g, "$1")
    .replace(/h$/, "");
}

export function parseAyahReference(q: string): { surah: number; ayah?: number } | null {
  const m = q.trim().match(/^(\d{1,3})(?:\s*[:.]\s*(\d{1,3}))?$/);
  if (!m) return null;
  const surah = Number(m[1]);
  if (surah < 1 || surah > 114) return null;
  return { surah, ayah: m[2] ? Number(m[2]) : undefined };
}

export function searchSurahs(list: SurahMeta[], query: string): SurahMeta[] {
  const q = query.trim();
  if (!q) return list;
  const ref = parseAyahReference(q);
  if (ref && !ref.ayah) return list.filter((s) => s.number === ref.surah);
  if (hasArabic(q)) {
    const nq = normalizeArabic(q).replace(/^(سوره|سورة)\s*/, "");
    return list.filter((s) => normalizeArabic(s.nameArabic).includes(nq));
  }
  const lq = normalizeLatin(q.replace(/^(surah|surat|sura)\s+/i, ""));
  const lower = q.toLowerCase();
  return list.filter((s) => {
    const name = normalizeLatin(s.transliteration);
    const nameNoAl = name.replace(/^a[lnrstdz]/, "");
    return name.includes(lq) || nameNoAl.includes(lq) || s.translation.toLowerCase().includes(lower);
  });
}

export interface AyahHit {
  surah: number;
  ayah: number;
  field: "arabic" | "en" | "id";
  snippet: string;
}

export function searchAyahs(rows: SearchRow[], query: string, limit = 50): { hits: AyahHit[]; total: number } {
  const q = query.trim();
  if (q.length < 2) return { hits: [], total: 0 };
  const hits: AyahHit[] = [];
  let total = 0;
  const push = (h: AyahHit) => {
    total++;
    if (hits.length < limit) hits.push(h);
  };
  if (hasArabic(q)) {
    const nq = normalizeArabic(q);
    if (!nq) return { hits: [], total: 0 };
    for (const [s, a, ar] of rows) if (normalizeArabic(ar).includes(nq)) push({ surah: s, ayah: a, field: "arabic", snippet: ar });
    return { hits, total };
  }
  const lq = q.toLowerCase();
  for (const [s, a, , en, id] of rows) {
    if (en.toLowerCase().includes(lq)) push({ surah: s, ayah: a, field: "en", snippet: en });
    else if (id.toLowerCase().includes(lq)) push({ surah: s, ayah: a, field: "id", snippet: id });
  }
  return { hits, total };
}
