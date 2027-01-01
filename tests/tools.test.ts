import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { wrap } from "@/lib/ayahCard";
import { buildRound, opening, type QuizAyah } from "@/lib/connect";
import { jumpTargets } from "@/lib/quickJump";
import { normalizeArabic } from "@/lib/quran/search";
import { toWords } from "@/lib/quran/words";
import type { SurahData, SurahMeta } from "@/lib/quran/types";

const data = <T,>(file: string) => JSON.parse(readFileSync(`public/quran-data/${file}`, "utf8")) as T;
const surahs = data<SurahMeta[]>("surahs.json");
const all: QuizAyah[] = surahs.flatMap((s) => data<SurahData>(`surah/${s.number}.json`).ayahs.map((a) => ({ g: a.g, surah: s.number, n: a.n, ar: a.ar })));
const of = (...n: number[]) => all.filter((a) => n.includes(a.surah));

describe("Quran text in the new tools", () => {
  it("splitting into words and wrapping lines gives every ayah back unchanged", () => {
    const changed = all.filter((a) => toWords(a.ar).join(" ") !== a.ar || wrap(toWords(a.ar), (s) => s.length, 40).join(" ") !== a.ar);
    expect(all).toHaveLength(6236);
    expect(changed).toEqual([]);
  });
  it("an opening is always the true beginning of the ayah", () => {
    for (const a of all) {
      const o = opening(a.ar);
      expect(a.ar.startsWith(o.text)).toBe(true);
      expect(o.more).toBe(o.text !== a.ar);
    }
  });
  it("wraps text without spaces between characters", () => {
    expect(wrap([..."経文接龍経文"], (s) => s.length, 4, "")).toEqual(["経文接龍", "経文"]);
  });
});

describe("connect the ayahs", () => {
  it("always asks for the real next ayah, with four different options", () => {
    for (const s of surahs) {
      const round = buildRound(of(s.number), of(s.number, s.number - 1 || 2, s.number - 2), 7);
      expect(round.length, `surah ${s.number}`).toBeGreaterThan(0);
      for (const q of round) {
        expect(q.answer.g).toBe(q.prompt.g + 1);
        expect(q.answer.surah).toBe(q.prompt.surah);
        expect(q.options).toContain(q.answer);
        expect(q.options).not.toContain(q.prompt);
        expect(new Set(q.options.map((a) => normalizeArabic(opening(a.ar).text))).size).toBe(4);
      }
    }
  });
  it("never asks what follows a repeated ayah", () => {
    const refrain = normalizeArabic(all.find((a) => a.surah === 55 && a.n === 13)!.ar);
    const round = buildRound(of(55), of(55), 3, 78);
    expect(round.length).toBeGreaterThan(10);
    for (const q of round) expect(normalizeArabic(q.prompt.ar)).not.toBe(refrain);
  });
  it("stays inside the chosen ayahs and is empty for a single one", () => {
    const part = of(2).filter((a) => a.n >= 10 && a.n <= 12);
    expect(buildRound(part, of(2), 1).map((q) => q.prompt.n).sort()).toEqual([10, 11]);
    expect(buildRound(part.slice(0, 1), of(2), 1)).toEqual([]);
  });
});

describe("quick jump", () => {
  const screens = [{ href: "/journal", label: "Jurnal" }];
  const hrefs = (q: string) => jumpTargets(q, surahs, screens).map((t) => t.href);
  it("understands references, in several scripts", () => {
    const want = ["/quran/2#ayah-255", "/mushaf?ayah=2:255"];
    for (const q of ["2:255", " 2 : 255 ", "٢:٢٥٥", "۲:۲۵۵", "२:२५५", "২:২৫৫"]) expect(hrefs(q), q).toEqual(want);
    expect(hrefs("2:287")).toEqual([]);
    expect(hrefs("115:1")).toEqual([]);
  });
  it("reads a number as surah, page or juz", () => {
    expect(hrefs("18")).toEqual(["/quran/18", "/mushaf?page=18", "/mushaf?page=342"]);
    expect(hrefs("604")).toEqual(["/mushaf?page=604"]);
    expect(hrefs("605")).toEqual([]);
    expect(hrefs("0")).toEqual([]);
  });
  it("finds surahs and screens by name", () => {
    expect(hrefs("kahf")[0]).toBe("/quran/18");
    expect(hrefs("الكهف")[0]).toBe("/quran/18");
    expect(hrefs("jur")[0]).toBe("/journal");
    expect(hrefs("")).toEqual(["/journal"]);
  });
});
