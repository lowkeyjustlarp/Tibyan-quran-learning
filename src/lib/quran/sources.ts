import type { TranslationId } from "./types";

export const TEXT_SOURCE = {
  name: "Tanzil Project — Uthmani text (Hafs)",
  provider: "AlQuran Cloud API",
  url: "https://tanzil.net",
  license: "Tanzil Quran Text License (CC BY 3.0): verbatim copying with attribution; the text must not be modified.",
} as const;

export interface TranslationInfo {
  id: TranslationId;
  name: string;
  translator: string;
  language: string;
  languageName: string;
}

export const TRANSLATIONS: TranslationInfo[] = [
  { id: "en.sahih", name: "Saheeh International", translator: "Saheeh International", language: "en", languageName: "English" },
  { id: "en.pickthall", name: "Pickthall", translator: "Mohammed Marmaduke William Pickthall", language: "en", languageName: "English" },
  { id: "id.indonesian", name: "Kemenag RI", translator: "Kementerian Agama Republik Indonesia", language: "id", languageName: "Bahasa Indonesia" },
  { id: "ur.jalandhry", name: "Jalandhry", translator: "Fateh Muhammad Jalandhry", language: "ur", languageName: "اردو" },
  { id: "tr.diyanet", name: "Diyanet İşleri", translator: "Diyanet İşleri Başkanlığı", language: "tr", languageName: "Türkçe" },
  { id: "ms.basmeih", name: "Basmeih", translator: "Abdullah Muhammad Basmeih", language: "ms", languageName: "Bahasa Melayu" },
  { id: "fr.hamidullah", name: "Hamidullah", translator: "Muhammad Hamidullah", language: "fr", languageName: "Français" },
  { id: "es.cortes", name: "Cortés", translator: "Julio Cortés", language: "es", languageName: "Español" },
];

export const translationInfo = (id: TranslationId) => TRANSLATIONS.find((t) => t.id === id) ?? TRANSLATIONS[0];

export interface Reciter {
  id: string;
  name: string;
  bitrate: number;
}

/** Recitations served by the Islamic Network CDN (documented at alquran.cloud/cdn). */
export const RECITERS: Reciter[] = [
  { id: "ar.alafasy", name: "Mishary Rashid Alafasy", bitrate: 128 },
  { id: "ar.husary", name: "Mahmoud Khalil Al-Husary", bitrate: 128 },
  { id: "ar.minshawi", name: "Mohamed Siddiq Al-Minshawi", bitrate: 128 },
  { id: "ar.abdulbasitmurattal", name: "Abdul Basit Abdus Samad (Murattal)", bitrate: 64 },
  { id: "ar.mahermuaiqly", name: "Maher Al-Muaiqly", bitrate: 128 },
];

export const audioUrl = (reciterId: string, globalAyah: number) => {
  const r = RECITERS.find((x) => x.id === reciterId) ?? RECITERS[0];
  return `https://cdn.islamic.network/quran/audio/${r.bitrate}/${r.id}/${globalAyah}.mp3`;
};

export interface TafsirInfo {
  id: string;
  name: string;
  author: string;
  language: "en" | "id" | "ar";
  provider: "quran.com" | "alquran.cloud";
  /** Remote resource id at the provider. */
  remoteId: string;
  note?: string;
}

export const TAFSIRS: TafsirInfo[] = [
  { id: "ibn-kathir-en", name: "Tafsir Ibn Kathir (Abridged)", author: "Hafiz Ibn Kathir", language: "en", provider: "quran.com", remoteId: "169" },
  { id: "tazkirul-quran-en", name: "Tazkirul Quran", author: "Maulana Wahiduddin Khan", language: "en", provider: "quran.com", remoteId: "817" },
  { id: "jalalayn-id", name: "Tafsir Jalalayn (Bahasa Indonesia)", author: "Jalaluddin al-Mahalli & Jalaluddin as-Suyuti", language: "id", provider: "alquran.cloud", remoteId: "id.jalalayn" },
  { id: "muyassar-ar", name: "At-Tafsir al-Muyassar", author: "King Fahd Complex", language: "ar", provider: "quran.com", remoteId: "16" },
];

export const WORDS_SOURCE = {
  name: "Quran.com API (Quran Foundation) — word-by-word",
  url: "https://api-docs.quran.foundation",
} as const;
