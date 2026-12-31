import type { TranslationId } from "@/lib/quran/types";

/** Text bundled with the app. */
export const CORE_LANGS = ["en", "id", "ar", "ur", "tr", "ms", "fr", "es"] as const;
/** Text downloaded when chosen (see locales.ts). */
export const LAZY_LANGS = ["ru", "de", "nl", "pt", "bs", "sw", "fa", "hi", "bn", "zh", "ja", "ko"] as const;
export const UI_LANGS = [...CORE_LANGS, ...LAZY_LANGS] as const;
export type CoreLang = (typeof CORE_LANGS)[number];
export type LazyLang = (typeof LAZY_LANGS)[number];
export type UiLang = (typeof UI_LANGS)[number];

/** Languages the word-by-word source has meanings in. */
export const WORD_LANGS = ["en", "id", "ur", "tr", "fa", "hi", "bn"] as const;
export type WordLang = (typeof WORD_LANGS)[number];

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
  wordLang: WordLang;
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
  ru: { name: "Russian", native: "Русский", dir: "ltr", locale: "ru-RU", translation: "ru.kuliev", tafsir: "ibn-kathir-en", wordLang: "en" },
  de: { name: "German", native: "Deutsch", dir: "ltr", locale: "de-DE", translation: "german_bubenheim", tafsir: "ibn-kathir-en", wordLang: "en" },
  nl: { name: "Dutch", native: "Nederlands", dir: "ltr", locale: "nl-NL", translation: "dutch_center", tafsir: "ibn-kathir-en", wordLang: "en" },
  pt: { name: "Portuguese", native: "Português", dir: "ltr", locale: "pt-BR", translation: "portuguese_nasr", tafsir: "ibn-kathir-en", wordLang: "en" },
  bs: { name: "Bosnian", native: "Bosanski", dir: "ltr", locale: "bs-BA", translation: "bosnian_mihanovich", tafsir: "ibn-kathir-en", wordLang: "en" },
  sw: { name: "Swahili", native: "Kiswahili", dir: "ltr", locale: "sw-TZ", translation: "swahili_barawani", tafsir: "ibn-kathir-en", wordLang: "en" },
  fa: { name: "Persian", native: "فارسی", dir: "rtl", locale: "fa-IR", translation: "persian_ih", tafsir: "ibn-kathir-en", wordLang: "fa" },
  hi: { name: "Hindi", native: "हिन्दी", dir: "ltr", locale: "hi-IN", translation: "hindi_omari", tafsir: "ibn-kathir-en", wordLang: "hi" },
  bn: { name: "Bengali", native: "বাংলা", dir: "ltr", locale: "bn-BD", translation: "bengali_rwwad", tafsir: "ibn-kathir-en", wordLang: "bn" },
  zh: { name: "Chinese", native: "简体中文", dir: "ltr", locale: "zh-CN", translation: "zh.jian", tafsir: "ibn-kathir-en", wordLang: "en" },
  ja: { name: "Japanese", native: "日本語", dir: "ltr", locale: "ja-JP", translation: "ja.japanese", tafsir: "ibn-kathir-en", wordLang: "en" },
  ko: { name: "Korean", native: "한국어", dir: "ltr", locale: "ko-KR", translation: "ko.hamedchoi", tafsir: "ibn-kathir-en", wordLang: "en" },
};

export const langInfo = (l: string | undefined): LanguageInfo => LANGUAGES[(l as UiLang) ?? "en"] ?? LANGUAGES.en;
export const isUiLang = (l: unknown): l is UiLang => typeof l === "string" && (UI_LANGS as readonly string[]).includes(l);
