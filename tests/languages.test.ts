import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { CORE_LANGS, LANGUAGES, LAZY_LANGS, UI_LANGS } from "@/lib/languages";
import { translate, toneLabel, type MsgKey } from "@/lib/i18n";
import { isLocaleReady, loadLocale, localeText } from "@/lib/locales";
import { msg, type MessageTable } from "@/lib/messages";
import { TRANSLATIONS, TAFSIRS, translationsFor } from "@/lib/quran/sources";
import { EXTRA_TRANSLATIONS, extraTranslationPath, isExtraTranslation, withTranslation, type ExtraTranslation, type SurahData } from "@/lib/quran/types";
import { TEXT_TONES } from "@/lib/data/types";
import { formatInterval } from "@/lib/srs";
import { goalMessages } from "@/lib/stats";
import { quranMsgs } from "@/messages/quran";

const KEYS: MsgKey[] = ["nav.settings", "common.save", "dash.continue", "dash.planSummary", "dash.doneOf", "dash.guestNote", "rev.caughtUp", "memo.saved", "tone.sample", "status.mastered", "rating.easy"];
const data = <T,>(file: string) => JSON.parse(readFileSync(`public/quran-data/${file}`, "utf8")) as T;
const surahs = data<{ ayahCount: number }[]>("surahs.json");

const modules = import.meta.glob<Record<string, unknown>>("../src/messages/*.ts", { eager: true });
const tables = [goalMessages, ...Object.values(modules).flatMap((m) => Object.values(m))].filter((t): t is MessageTable<string> => !!t && typeof t === "object" && "$name" in t);

beforeAll(async () => {
  expect(isLocaleReady("ru")).toBe(false);
  await Promise.all(LAZY_LANGS.map(loadLocale));
});

describe("interface languages", () => {
  it("every language translates every checked string (no English fallback)", () => {
    for (const l of UI_LANGS) {
      if (l === "en") continue;
      for (const k of KEYS) expect(translate(l, k), `${l} ${k}`).not.toBe(translate("en", k));
    }
  });

  it("downloaded languages define every string of every table, with the same placeholders", () => {
    expect(tables.length).toBeGreaterThan(30);
    expect(new Set(tables.map((t) => t.$name)).size).toBe(tables.length);
    const holes = (s: string) => [...new Set(s.match(/\{\w+\}/g) ?? [])].sort().join();
    const problems: string[] = [];
    for (const l of LAZY_LANGS)
      for (const t of tables)
        for (const [k, en] of Object.entries(t.en)) {
          const v = localeText(l, t.$name, k);
          if (!v?.trim()) problems.push(`${l} ${t.$name}.${k} missing`);
          else if (holes(v) !== holes(en) || v.split("|").length > 2) problems.push(`${l} ${t.$name}.${k} placeholders`);
        }
    expect(problems).toEqual([]);
  });

  it("falls back to English only for unknown languages", () => {
    expect(msg(quranMsgs, "xx", "footnotes")).toBe("Footnotes");
    expect(msg(quranMsgs, "de", "footnotes")).toBe("Fußnoten");
  });

  it("every language has text-style labels", () => {
    for (const l of UI_LANGS) for (const tone of TEXT_TONES) expect(toneLabel(l, tone), `${l} ${tone}`).toBeTruthy();
  });

  it("every language's default translation and tafsir exist", () => {
    for (const l of UI_LANGS) {
      const tr = TRANSLATIONS.find((t) => t.id === LANGUAGES[l].translation);
      expect(tr, l).toBeTruthy();
      if (l !== "ar") expect(tr!.language).toBe(l);
      expect(TAFSIRS.some((t) => t.id === LANGUAGES[l].tafsir)).toBe(true);
    }
  });

  it("Arabic, Urdu and Persian are right-to-left", () => {
    expect(UI_LANGS.filter((l) => LANGUAGES[l].dir === "rtl").sort()).toEqual(["ar", "fa", "ur"]);
  });

  it("formats review intervals in each language", () => {
    expect(formatInterval(3, "en")).toBe("3 days");
    expect(formatInterval(1, "en")).toBe("1 day");
    expect(formatInterval(60, "en")).toBe("2 months");
    for (const l of UI_LANGS) expect(formatInterval(7, l)).toMatch(/[7٧۷৭]/);
  });
});

describe("Quran translations", () => {
  it("lists every stored edition with a named translator, own language first", () => {
    const ids = TRANSLATIONS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.filter(isExtraTranslation).sort()).toEqual([...EXTRA_TRANSLATIONS].sort());
    for (const t of TRANSLATIONS) expect(t.translator && t.via, t.id).toBeTruthy();
    expect(translationsFor("ja").slice(0, 2).every((t) => t.language === "ja")).toBe(true);
    // Korean and Malay have one edition with a known translator; Arabic needs none.
    for (const l of [...CORE_LANGS, ...LAZY_LANGS]) if (!["ar", "ko", "ms"].includes(l)) expect(TRANSLATIONS.filter((t) => t.language === l).length, l).toBeGreaterThanOrEqual(2);
  });

  it("has text for all 6236 ayahs in every edition", () => {
    for (const id of EXTRA_TRANSLATIONS)
      surahs.forEach((s, i) => {
        const { t } = data<ExtraTranslation>(extraTranslationPath(id, i + 1));
        if (t.length !== s.ayahCount || t.some((x) => !x.trim())) throw new Error(`${id} ${i + 1} is incomplete`);
      });
  });

  it("adds a translation and its footnotes without touching the Arabic or the original", () => {
    const base = data<SurahData>("surah/112.json");
    const merged = withTranslation(base, "english_rwwad", data<ExtraTranslation>(extraTranslationPath("english_rwwad", 112)));
    expect(merged.ayahs[0].tr.english_rwwad).toContain("Allah");
    expect(merged.ayahs[0].notes).toBeTruthy();
    expect(merged.ayahs.map((a) => a.ar)).toEqual(base.ayahs.map((a) => a.ar));
    expect(base.ayahs[0].tr).not.toHaveProperty("english_rwwad");
    expect(withTranslation(base, "ru.kuliev", null).ayahs[0].tr["ru.kuliev"]).toBe("");
  });
});
