export type TranslationId = "en.sahih" | "id.indonesian" | "en.pickthall" | "ur.jalandhry" | "tr.diyanet" | "ms.basmeih" | "fr.hamidullah" | "es.cortes";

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
  tr: Record<TranslationId, string>;
}

export interface SurahData extends SurahMeta {
  /** Basmala shown above the surah (not part of ayah 1), or null. */
  basmala: string | null;
  ayahs: Ayah[];
}

/** [surah, ayah, simpleCleanArabic, en.sahih, id.indonesian] */
export type SearchRow = [number, number, string, string, string];

export type AyahKey = `${number}:${number}`;
