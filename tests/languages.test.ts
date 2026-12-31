import { describe, expect, it } from "vitest";
import { LANGUAGES, UI_LANGS } from "@/lib/languages";
import { translate, TONE_LABELS, type MsgKey } from "@/lib/i18n";
import { TRANSLATIONS, TAFSIRS } from "@/lib/quran/sources";
import { formatInterval } from "@/lib/srs";
import surah112 from "../public/quran-data/surah/112.json";

const KEYS: MsgKey[] = ["nav.dashboard", "nav.settings", "common.save", "dash.continue", "dash.planSummary", "dash.doneOf", "dash.guestNote", "rev.caughtUp", "memo.saved", "tone.sample", "status.mastered", "rating.easy"];

describe("interface languages", () => {
  it("every language translates every checked string (no English fallback)", () => {
    for (const l of UI_LANGS) {
      if (l === "en") continue;
      for (const k of KEYS) expect(translate(l, k), `${l} ${k}`).not.toBe(translate("en", k));
    }
  });

  it("every language has text-style labels", () => {
    for (const l of UI_LANGS) expect(Object.keys(TONE_LABELS[l])).toHaveLength(8);
  });

  it("every language's default translation and tafsir exist, and the snapshot carries them", () => {
    for (const l of UI_LANGS) {
      const info = LANGUAGES[l];
      expect(TRANSLATIONS.some((t) => t.id === info.translation)).toBe(true);
      expect(TAFSIRS.some((t) => t.id === info.tafsir)).toBe(true);
      expect((surah112.ayahs[0].tr as Record<string, string>)[info.translation]).toBeTruthy();
    }
  });

  it("Arabic and Urdu are right-to-left", () => {
    expect(LANGUAGES.ar.dir).toBe("rtl");
    expect(LANGUAGES.ur.dir).toBe("rtl");
    expect(LANGUAGES.fr.dir).toBe("ltr");
  });

  it("formats review intervals in each language", () => {
    expect(formatInterval(3, "en")).toBe("3 days");
    expect(formatInterval(1, "en")).toBe("1 day");
    expect(formatInterval(60, "en")).toBe("2 months");
    for (const l of UI_LANGS) expect(formatInterval(7, l)).toMatch(/7|٧|۷/);
  });
});
