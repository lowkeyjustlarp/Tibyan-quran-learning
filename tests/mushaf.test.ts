import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isPageRead, juzProgress, khatamStats, markPages, newKhatam } from "@/lib/khatam";
import { MUSHAF_FILES, MUSHAF_PAGES, ayahEnd, ayahOfGlobal, clampPage, firstAyahOfPage, globalAyah, juzOfPage, lastAyahOfPage, mushafFileOf, pageOfGlobal, pageOfJuz, pageOfSurah, parseMushafAyah, spreadOf, surahOfPage, type MushafFile, type MushafLine } from "@/lib/quran/mushaf";
import { isSelfTracked } from "@/lib/pomodoro";
import type { SurahData } from "@/lib/quran/types";

const data = <T,>(file: string) => JSON.parse(readFileSync(`public/quran-data/${file}`, "utf8")) as T;
const surahs = Array.from({ length: 114 }, (_, i) => data<SurahData>(`surah/${i + 1}.json`));
const pages: MushafLine[][] = Array.from({ length: MUSHAF_FILES }, (_, i) => data<MushafFile>(`mushaf/${i + 1}.json`)).flatMap((f) => f.pages);

describe("mushaf pages", () => {
  it("contains every ayah once, in order, with exactly the verified text", () => {
    const text = new Map<string, string[]>();
    const ends: string[] = [];
    for (const page of pages)
      for (const l of page)
        if (!l.t)
          for (const [n, words, end] of l.runs) {
            const key = `${l.s}:${n}`;
            if (!text.has(key)) text.set(key, []);
            text.get(key)!.push(...words);
            if (end) ends.push(key);
          }
    const expected = surahs.flatMap((s) => s.ayahs.map((a) => [`${s.number}:${a.n}`, a.ar] as const));
    expect([...text].map(([k, w]) => [k, w.join(" ")])).toEqual(expected);
    expect(ends).toEqual(expected.map(([k]) => k));
  });

  it("has 15 lines on every page except the two opening pages", () => {
    expect(pages).toHaveLength(MUSHAF_PAGES);
    expect(pages.map((p) => p.length).filter((n) => n !== 15)).toEqual([8, 8]);
  });

  it("gives every surah one title, and its exact basmala where it has one", () => {
    const lines = pages.flat();
    expect(lines.filter((l) => l.t === "surah").map((l) => l.s)).toEqual(surahs.map((s) => s.number));
    expect(lines.flatMap((l) => (l.t === "basmala" ? [[l.s, l.text]] : []))).toEqual(surahs.filter((s) => s.basmala).map((s) => [s.number, s.basmala]));
  });

  it("finds pages the same way as the surah data", () => {
    for (const s of surahs) {
      expect(pageOfSurah(s.number)).toBe(s.ayahs[0].page);
      for (const a of s.ayahs) {
        if (pageOfGlobal(a.g) !== a.page || globalAyah(s.number, a.n) !== a.g) throw new Error(`${s.number}:${a.n}`);
        const back = ayahOfGlobal(a.g);
        if (back.surah !== s.number || back.ayah !== a.n) throw new Error(`back ${s.number}:${a.n}`);
      }
    }
    expect([firstAyahOfPage(1), lastAyahOfPage(1), lastAyahOfPage(604)]).toEqual([1, 7, 6236]);
    expect([juzOfPage(1), juzOfPage(21), juzOfPage(22), juzOfPage(604), pageOfJuz(30)]).toEqual([1, 1, 2, 30, 582]);
    expect(surahOfPage(604)).toBe(112);
    expect([mushafFileOf(20), mushafFileOf(21), mushafFileOf(604)]).toEqual([1, 2, 31]);
  });

  it("handles addresses, spreads and ayah numbers", () => {
    expect(parseMushafAyah("2:255")).toBe(262);
    for (const bad of [null, "", "2:287", "115:1", "0:1", "2:0", "x"]) expect(parseMushafAyah(bad)).toBeNull();
    expect([clampPage(0), clampPage(9999), clampPage(NaN), clampPage(12)]).toEqual([1, 604, 1, 12]);
    expect([spreadOf(1), spreadOf(2), spreadOf(604)]).toEqual([[1, 2], [1, 2], [603, 604]]);
    expect(ayahEnd(286)).toBe("\u06DD٢٨٦");
    expect(isSelfTracked("/mushaf")).toBe(true);
  });
});

describe("khatam", () => {
  const day1 = new Date(2027, 0, 1, 20);
  it("plans the remaining pages over the remaining days", () => {
    let k = newKhatam(30, 0, day1);
    expect(khatamStats(k, day1)).toMatchObject({ done: 0, today: 0, target: 21, complete: false, nextPage: 1, end: new Date(2027, 0, 30) });
    k = markPages(k, [1, 2, 2, 700], true, day1);
    expect(khatamStats(k, day1)).toMatchObject({ done: 2, today: 2, target: 21, nextPage: 3 });
    // Nothing read for ten days: the rest is spread over the 20 days left.
    const day11 = new Date(2027, 0, 11, 6);
    expect(khatamStats(k, day11)).toMatchObject({ done: 2, today: 0, target: Math.ceil(602 / 20) });
    // Past the target date everything left is due.
    expect(khatamStats(k, new Date(2027, 5, 1)).target).toBe(602);
  });

  it("unmarks pages and never changes the original", () => {
    const k = markPages(newKhatam(30, 0, day1), [5], true, day1);
    const undone = markPages(k, [5], false, day1);
    expect([isPageRead(k, 5), isPageRead(undone, 5), undone.dayCount]).toEqual([true, false, 0]);
  });

  it("recognises a finished reading and counts each page in exactly one juz", () => {
    const k = markPages(newKhatam(30, 1, day1), Array.from({ length: 604 }, (_, i) => i + 1), true, day1);
    expect(khatamStats(k, day1)).toMatchObject({ done: 604, complete: true });
    const juz = Array.from({ length: 30 }, (_, i) => juzProgress(k, i + 1));
    expect(juz.every((j) => j.done === j.total)).toBe(true);
    expect(juz.reduce((a, j) => a + j.total, 0)).toBe(604);
    expect(juzProgress(null, 1)).toEqual({ done: 0, total: 21 });
  });
});
