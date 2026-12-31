/** Bundled inside every surah file. */
export type CoreTranslationId = "en.sahih" | "id.indonesian" | "en.pickthall" | "ur.jalandhry" | "tr.diyanet" | "ms.basmeih" | "fr.hamidullah" | "es.cortes";

/** Stored separately (quran-data/tr/{id}/{surah}.json) and loaded only when chosen. */
export const EXTRA_TRANSLATIONS = [
  "english_rwwad",
  "indonesian_sabiq",
  "indonesian_complex",
  "urdu_junagarhi",
  "turkish_rwwad",
  "french_rashid",
  "french_montada",
  "spanish_garcia",
  "spanish_montada_eu",
  "ru.kuliev",
  "ru.abuadel",
  "ko.hamedchoi",
  "ja.japanese",
  "japanese_saeedsato",
  "zh.jian",
  "zh.mazhonggang",
  "german_bubenheim",
  "german_rwwad",
  "fa.fooladvand",
  "persian_ih",
  "bengali_rwwad",
  "bn.bengali",
  "hindi_omari",
  "hi.farooq",
  "portuguese_nasr",
  "pt.elhayek",
  "dutch_center",
  "nl.siregar",
  "bosnian_mihanovich",
  "bosnian_rwwad",
  "swahili_barawani",
  "swahili_rwwad",
] as const;
export type ExtraTranslationId = (typeof EXTRA_TRANSLATIONS)[number];
export type TranslationId = CoreTranslationId | ExtraTranslationId;

export const isExtraTranslation = (id: string): id is ExtraTranslationId => (EXTRA_TRANSLATIONS as readonly string[]).includes(id);
export const extraTranslationPath = (id: ExtraTranslationId, surah: number) => `tr/${id}/${surah}.json`;

/** `t`: text per ayah. `f`: the translator's footnotes by ayah number. */
export interface ExtraTranslation {
  t: string[];
  f?: Record<string, string>;
}

export interface SurahMeta {
  number: number;
  nameArabic: string;
  transliteration: string;
  translation: string;
  revelationType: "Meccan" | "Medinan";
  ayahCount: number;
}

export interface Ayah {
  /** Ayah number within the surah. */
  n: number;
  /** Global ayah number (1–6236), used for audio files. */
  g: number;
  juz: number;
  page: number;
  sajda: boolean;
  /** Uthmani Arabic text, verbatim from the Tanzil source. */
  ar: string;
  translit: string;
  /** Extra translations are present once loaded; an empty string means loading failed. */
  tr: Record<CoreTranslationId, string> & Partial<Record<ExtraTranslationId, string>>;
  /** Footnotes of the loaded extra translation. */
  notes?: string;
}

export interface SurahData extends SurahMeta {
  /** Basmala shown above the surah (not part of ayah 1), or null. */
  basmala: string | null;
  ayahs: Ayah[];
}

/** [surah, ayah, simpleCleanArabic, en.sahih, id.indonesian] */
export type SearchRow = [number, number, string, string, string];

export type AyahKey = `${number}:${number}`;

/** Adds an extra translation to a surah without changing the original object. */
export function withTranslation(surah: SurahData, id: ExtraTranslationId, extra: ExtraTranslation | null): SurahData {
  return { ...surah, ayahs: surah.ayahs.map((a, i) => ({ ...a, tr: { ...a.tr, [id]: extra?.t[i] ?? "" }, notes: extra?.f?.[a.n] })) };
}
