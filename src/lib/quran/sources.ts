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
  /** Where the text was published, with its version if there is one. */
  via: string;
}

export const TRANSLATIONS: TranslationInfo[] = [
  { id: "en.sahih", name: "Saheeh International", translator: "Saheeh International", language: "en", languageName: "English", via: "Tanzil" },
  { id: "en.pickthall", name: "Pickthall", translator: "Mohammed Marmaduke William Pickthall", language: "en", languageName: "English", via: "Tanzil" },
  { id: "id.indonesian", name: "Kemenag RI", translator: "Kementerian Agama Republik Indonesia", language: "id", languageName: "Bahasa Indonesia", via: "Tanzil" },
  { id: "ur.jalandhry", name: "Jalandhry", translator: "Fateh Muhammad Jalandhry", language: "ur", languageName: "اردو", via: "Tanzil" },
  { id: "tr.diyanet", name: "Diyanet İşleri", translator: "Diyanet İşleri Başkanlığı", language: "tr", languageName: "Türkçe", via: "Tanzil" },
  { id: "ms.basmeih", name: "Basmeih", translator: "Abdullah Muhammad Basmeih", language: "ms", languageName: "Bahasa Melayu", via: "Tanzil" },
  { id: "fr.hamidullah", name: "Hamidullah", translator: "Muhammad Hamidullah", language: "fr", languageName: "Français", via: "Tanzil" },
  { id: "es.cortes", name: "Cortés", translator: "Julio Cortés", language: "es", languageName: "Español", via: "Tanzil" },
  { id: "english_rwwad", name: "Rowwad", translator: "Rowwad Translation Center", language: "en", languageName: "English", via: "QuranEnc.com v1.0.22" },
  { id: "indonesian_sabiq", name: "Sabiq", translator: "The Sabiq Company", language: "id", languageName: "Bahasa Indonesia", via: "QuranEnc.com v1.1.3" },
  { id: "indonesian_complex", name: "Kompleks Raja Fahd", translator: "King Fahd Complex (edisi Kementerian Agama RI)", language: "id", languageName: "Bahasa Indonesia", via: "QuranEnc.com v1.0.1" },
  { id: "urdu_junagarhi", name: "Junagarhi", translator: "Muhammad Junagarhi", language: "ur", languageName: "اردو", via: "QuranEnc.com v1.1.3" },
  { id: "turkish_rwwad", name: "Rowwad", translator: "Rowwad Translation Center", language: "tr", languageName: "Türkçe", via: "QuranEnc.com v1.0.4" },
  { id: "french_rashid", name: "Rachid Maach", translator: "Rachid Maach", language: "fr", languageName: "Français", via: "QuranEnc.com v1.0.6" },
  { id: "french_montada", name: "Noor International", translator: "Nabil Ridwan (Noor International Center)", language: "fr", languageName: "Français", via: "QuranEnc.com v1.0.0" },
  { id: "spanish_garcia", name: "Isa García", translator: "Muhammad Isa García", language: "es", languageName: "Español", via: "QuranEnc.com v1.0.3" },
  { id: "spanish_montada_eu", name: "Noor International", translator: "Noor International Center", language: "es", languageName: "Español", via: "QuranEnc.com v1.0.1" },
  { id: "ru.kuliev", name: "Кулиев", translator: "Эльмир Кулиев (Elmir Kuliev)", language: "ru", languageName: "Русский", via: "Tanzil" },
  { id: "ru.abuadel", name: "Абу Адель", translator: "Абу Адель (Abu Adel)", language: "ru", languageName: "Русский", via: "Tanzil" },
  { id: "ko.hamedchoi", name: "최영길", translator: "Hamed Choi (최영길)", language: "ko", languageName: "한국어", via: "Quran.com" },
  { id: "ja.japanese", name: "三田了一", translator: "三田了一 (Ryoichi Mita)", language: "ja", languageName: "日本語", via: "Tanzil" },
  { id: "japanese_saeedsato", name: "サイード佐藤", translator: "サイード佐藤 (Saeed Sato)", language: "ja", languageName: "日本語", via: "QuranEnc.com v1.0.13" },
  { id: "zh.jian", name: "马坚", translator: "马坚 (Ma Jian)", language: "zh", languageName: "简体中文", via: "Tanzil" },
  { id: "zh.mazhonggang", name: "马仲刚", translator: "马仲刚 (Ma Zhonggang)", language: "zh", languageName: "简体中文", via: "Tanzil" },
  { id: "german_bubenheim", name: "Bubenheim & Elyas", translator: "Frank Bubenheim & Nadeem Elyas", language: "de", languageName: "Deutsch", via: "QuranEnc.com v1.1.6" },
  { id: "german_rwwad", name: "Rowwad", translator: "Rowwad Translation Center", language: "de", languageName: "Deutsch", via: "QuranEnc.com v1.0.16" },
  { id: "fa.fooladvand", name: "فولادوند", translator: "محمدمهدی فولادوند (Mohammad Mahdi Fooladvand)", language: "fa", languageName: "فارسی", via: "Tanzil" },
  { id: "persian_ih", name: "روّاد", translator: "Rowwad Translation Center", language: "fa", languageName: "فارسی", via: "QuranEnc.com v1.1.3" },
  { id: "bengali_rwwad", name: "রুওয়াদ", translator: "Rowwad Translation Center", language: "bn", languageName: "বাংলা", via: "QuranEnc.com v1.1.4" },
  { id: "bn.bengali", name: "মুহিউদ্দীন খান", translator: "মুহিউদ্দীন খান (Muhiuddin Khan)", language: "bn", languageName: "বাংলা", via: "Tanzil" },
  { id: "hindi_omari", name: "अज़ीज़ुल हक़ अल-उमरी", translator: "अज़ीज़ुल हक़ अल-उमरी (Azizul Haq Al-Omari)", language: "hi", languageName: "हिन्दी", via: "QuranEnc.com v1.1.5" },
  { id: "hi.farooq", name: "फ़ारूक़ ख़ान व अहमद", translator: "Muhammad Farooq Khan & Muhammad Ahmed", language: "hi", languageName: "हिन्दी", via: "Tanzil" },
  { id: "portuguese_nasr", name: "Helmi Nasr", translator: "Helmi Nasr", language: "pt", languageName: "Português", via: "QuranEnc.com v1.4.1" },
  { id: "pt.elhayek", name: "Samir El-Hayek", translator: "Samir El-Hayek", language: "pt", languageName: "Português", via: "Tanzil" },
  { id: "dutch_center", name: "Rowwad", translator: "Dutch Islamic Center & Rowwad Translation Center", language: "nl", languageName: "Nederlands", via: "QuranEnc.com v2.0.10" },
  { id: "nl.siregar", name: "Siregar", translator: "Sofian S. Siregar", language: "nl", languageName: "Nederlands", via: "Tanzil" },
  { id: "bosnian_mihanovich", name: "Mehanović", translator: "Muhamed Mehanović", language: "bs", languageName: "Bosanski", via: "QuranEnc.com v1.1.2" },
  { id: "bosnian_rwwad", name: "Rowwad", translator: "Rowwad Translation Center", language: "bs", languageName: "Bosanski", via: "QuranEnc.com v2.0.4" },
  { id: "swahili_barawani", name: "Al-Barwani", translator: "Ali Muhsin Al-Barwani", language: "sw", languageName: "Kiswahili", via: "QuranEnc.com v1.0.1" },
  { id: "swahili_rwwad", name: "Rowwad", translator: "Rowwad Translation Center", language: "sw", languageName: "Kiswahili", via: "QuranEnc.com v1.0.6" },
];

/** All translations with the learner's own language first. */
export const translationsFor = (lang: string) => {
  const rank = (t: TranslationInfo) => (t.language === lang ? 0 : t.language === "en" ? 1 : 2);
  return [...TRANSLATIONS].sort((a, b) => rank(a) - rank(b) || a.language.localeCompare(b.language));
};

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
