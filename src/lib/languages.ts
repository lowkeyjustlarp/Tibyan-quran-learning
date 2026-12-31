import type { TranslationId } from "@/lib/quran/types";

export const UI_LANGS = ["en", "id", "ar", "ur", "tr", "ms", "fr", "es"] as const;
export type UiLang = (typeof UI_LANGS)[number];

export interface LanguageInfo {
  /** English name. */
  name: string;
  /** Name in the language itself. */
  native: string;
  dir: "ltr" | "rtl";
  /** BCP-47 locale for dates and numbers. */
  locale: string;
  /** Default Quran translation for this language. */
  translation: TranslationId;
  /** Default tafsir id (see TAFSIRS). */
  tafsir: string;
  /** Language the word-by-word source supports; others fall back to English. */
  wordLang: "en" | "id" | "ur" | "tr";
}

export const LANGUAGES: Record<UiLang, LanguageInfo> = {
  en: { name: "English", native: "English", dir: "ltr", locale: "en-GB", translation: "en.sahih", tafsir: "ibn-kathir-en", wordLang: "en" },
  id: { name: "Indonesian", native: "Bahasa Indonesia", dir: "ltr", locale: "id-ID", translation: "id.indonesian", tafsir: "jalalayn-id", wordLang: "id" },
  ar: { name: "Arabic", native: "العربية", dir: "rtl", locale: "ar", translation: "en.sahih", tafsir: "muyassar-ar", wordLang: "en" },
  ur: { name: "Urdu", native: "اردو", dir: "rtl", locale: "ur-PK", translation: "ur.jalandhry", tafsir: "ibn-kathir-en", wordLang: "ur" },
  tr: { name: "Turkish", native: "Türkçe", dir: "ltr", locale: "tr-TR", translation: "tr.diyanet", tafsir: "ibn-kathir-en", wordLang: "tr" },
  ms: { name: "Malay", native: "Bahasa Melayu", dir: "ltr", locale: "ms-MY", translation: "ms.basmeih", tafsir: "ibn-kathir-en", wordLang: "en" },
  fr: { name: "French", native: "Français", dir: "ltr", locale: "fr-FR", translation: "fr.hamidullah", tafsir: "ibn-kathir-en", wordLang: "en" },
  es: { name: "Spanish", native: "Español", dir: "ltr", locale: "es-ES", translation: "es.cortes", tafsir: "ibn-kathir-en", wordLang: "en" },
};

export const langInfo = (l: string | undefined): LanguageInfo => LANGUAGES[(l as UiLang) ?? "en"] ?? LANGUAGES.en;
export const isUiLang = (l: unknown): l is UiLang => typeof l === "string" && (UI_LANGS as readonly string[]).includes(l);
