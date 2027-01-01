import { parseAyahReference, searchSurahs } from "@/lib/quran/search";
import { MUSHAF_PAGES, pageOfJuz, parseMushafAyah } from "@/lib/quran/mushaf";
import type { SurahMeta } from "@/lib/quran/types";

export type JumpTarget =
  | { kind: "ayah"; href: string; surah: SurahMeta; ayah: number; mushaf: boolean }
  | { kind: "surah"; href: string; surah: SurahMeta }
  | { kind: "page"; href: string; n: number }
  | { kind: "juz"; href: string; n: number }
  | { kind: "screen"; href: string; label: string }
  | { kind: "search"; href: string; q: string };

/** What a short query may mean: "2:255", "36", "kahf", "jurnal" … Best guesses first. */
export function jumpTargets(query: string, surahs: SurahMeta[], screens: { href: string; label: string }[]): JumpTarget[] {
  // Arabic, Persian, Hindi and Bengali keyboards type their own digits.
  const q = query.trim().replace(/[٠-٩۰-۹०-९০-৯]/g, (d) => String((d.charCodeAt(0) & 0xf) - (/[०-९০-৯]/.test(d) ? 6 : 0)));
  const allScreens = screens.map((s) => ({ kind: "screen" as const, ...s }));
  if (!q) return allScreens;
  const out: JumpTarget[] = [];

  const ref = parseAyahReference(q);
  if (ref?.ayah != null) {
    const surah = surahs[ref.surah - 1];
    const key = `${ref.surah}:${ref.ayah}`;
    if (surah && parseMushafAyah(key) != null) {
      out.push({ kind: "ayah", href: `/quran/${ref.surah}#ayah-${ref.ayah}`, surah, ayah: ref.ayah, mushaf: false });
      out.push({ kind: "ayah", href: `/mushaf?ayah=${key}`, surah, ayah: ref.ayah, mushaf: true });
    }
    return out;
  }
  if (/^[\d\s:.]+$/.test(q)) {
    const n = Number(q);
    if (n >= 1 && surahs[n - 1]) out.push({ kind: "surah", href: `/quran/${n}`, surah: surahs[n - 1] });
    if (n >= 1 && n <= MUSHAF_PAGES) out.push({ kind: "page", href: `/mushaf?page=${n}`, n });
    if (n >= 1 && n <= 30) out.push({ kind: "juz", href: `/mushaf?page=${pageOfJuz(n)}`, n });
    return out;
  }
  const lower = q.toLocaleLowerCase();
  out.push(...allScreens.filter((s) => s.label.toLocaleLowerCase().includes(lower)));
  out.push(...searchSurahs(surahs, q).slice(0, 6).map((surah) => ({ kind: "surah" as const, href: `/quran/${surah.number}`, surah })));
  if (q.length >= 3) out.push({ kind: "search", href: `/quran?q=${encodeURIComponent(q)}`, q });
  return out;
}
