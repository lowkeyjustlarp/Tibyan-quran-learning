import { describe, expect, it } from "vitest";
import { normalizeArabic, normalizeLatin, parseAyahReference, searchAyahs, searchSurahs } from "@/lib/quran/search";
import surahs from "../public/quran-data/surahs.json";
import type { SearchRow, SurahMeta } from "@/lib/quran/types";
import index from "../public/quran-data/search.json";

const list = surahs as SurahMeta[];

describe("quran data snapshot", () => {
  it("has 114 surahs and 6236 ayahs", () => {
    expect(list).toHaveLength(114);
    expect(list.reduce((a, s) => a + s.ayahCount, 0)).toBe(6236);
    expect((index as SearchRow[]).length).toBe(6236);
  });
});

describe("search", () => {
  it("finds surahs by loose transliteration, number, translation and Arabic", () => {
    expect(searchSurahs(list, "fatihah")[0].number).toBe(1);
    expect(searchSurahs(list, "Surah Baqarah")[0].number).toBe(2);
    expect(searchSurahs(list, "36")[0].number).toBe(36);
    expect(searchSurahs(list, "the cave").map((s) => s.number)).toContain(18);
    expect(searchSurahs(list, "الكهف").map((s) => s.number)).toContain(18);
  });

  it("parses references", () => {
    expect(parseAyahReference("2:255")).toEqual({ surah: 2, ayah: 255 });
    expect(parseAyahReference("115")).toBeNull();
  });

  it("matches Arabic regardless of diacritics", () => {
    expect(normalizeArabic("ٱلرَّحْمَٰنِ")).toBe(normalizeArabic("الرحمن"));
    const r = searchAyahs(index as SearchRow[], "الله الصمد");
    expect(r.hits.some((h) => h.surah === 112 && h.ayah === 2)).toBe(true);
  });

  it("searches translations", () => {
    const r = searchAyahs(index as SearchRow[], "the Ever-Living, the Sustainer", 500);
    expect(r.hits.some((h) => h.surah === 2 && h.ayah === 255)).toBe(true);
    expect(normalizeLatin("Al-Faatiha")).toBe(normalizeLatin("alfatihah"));
  });
});
