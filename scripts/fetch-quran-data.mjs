#!/usr/bin/env node
/**
 * Builds TIBYAN's verified Quran snapshot from the AlQuran Cloud API
 * (https://alquran.cloud/api), which serves the Tanzil Project Quran text
 * (https://tanzil.net) and published translations.
 *
 * The scripture text is copied verbatim. The only structural step is this:
 * AlQuran Cloud prepends the Basmala to the text of ayah 1 of every surah
 * except Al-Fatiha (where it IS ayah 1) and At-Tawbah (which has none).
 * The Basmala is not part of those ayahs in the Hafs numbering, so it is
 * moved, unchanged, into a separate `basmala` field shown as a surah header.
 *
 * Usage: node scripts/fetch-quran-data.mjs
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const API = "https://api.alquran.cloud/v1";
const OUT = path.join(process.cwd(), "public", "quran-data");

const TEXT_EDITION = "quran-uthmani";
const SEARCH_EDITION = "quran-simple-clean";
const TRANSLATIONS = [
  { id: "en.sahih", name: "Saheeh International", language: "en" },
  { id: "id.indonesian", name: "Kementerian Agama Republik Indonesia", language: "id" },
  { id: "ur.jalandhry", name: "Fateh Muhammad Jalandhry", language: "ur" },
  { id: "tr.diyanet", name: "Diyanet İşleri Başkanlığı", language: "tr" },
  { id: "ms.basmeih", name: "Abdullah Muhammad Basmeih", language: "ms" },
  { id: "fr.hamidullah", name: "Muhammad Hamidullah", language: "fr" },
  { id: "es.cortes", name: "Julio Cortés", language: "es" },
  { id: "en.pickthall", name: "Mohammed Marmaduke William Pickthall", language: "en" },
];
const TRANSLITERATION = "en.transliteration";

async function getEdition(id) {
  const res = await fetch(`${API}/quran/${id}`);
  if (!res.ok) throw new Error(`Failed to fetch ${id}: HTTP ${res.status}`);
  const json = await res.json();
  if (json.code !== 200) throw new Error(`Bad response for ${id}`);
  console.log(`fetched ${id}`);
  return json.data;
}

const clean = (t) => t.replace(/\r?\n/g, "").trim();

const skeleton = (w) => w.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "");

/**
 * Splits a leading Basmala from ayah 1. Words are matched against 1:1 by their
 * consonant skeleton (some surahs, e.g. 95 and 97, carry an extra shadda on the
 * first letter). The words moved into `basmala` are kept exactly as found.
 */
function splitBasmala(text, basmalaWords) {
  const words = text.split(/\s+/);
  const matches = basmalaWords.every((w, i) => words[i] !== undefined && skeleton(words[i]) === skeleton(w));
  if (!matches) return { basmala: null, text };
  return { basmala: words.slice(0, basmalaWords.length).join(" "), text: words.slice(basmalaWords.length).join(" ") };
}

async function main() {
  const [uthmani, simple, translit, ...translations] = await Promise.all([
    getEdition(TEXT_EDITION),
    getEdition(SEARCH_EDITION),
    getEdition(TRANSLITERATION),
    ...TRANSLATIONS.map((t) => getEdition(t.id)),
  ]);

  if (uthmani.surahs.length !== 114) throw new Error("Expected 114 surahs");
  const basmalaU = clean(uthmani.surahs[0].ayahs[0].text).split(/\s+/);
  const basmalaS = clean(simple.surahs[0].ayahs[0].text).split(/\s+/);

  await mkdir(path.join(OUT, "surah"), { recursive: true });
  const surahs = [];
  const search = [];
  let total = 0;

  for (let s = 0; s < 114; s++) {
    const su = uthmani.surahs[s];
    const meta = {
      number: su.number,
      nameArabic: su.name,
      transliteration: su.englishName,
      translation: su.englishNameTranslation,
      revelationType: su.revelationType,
      ayahCount: su.ayahs.length,
    };
    surahs.push(meta);
    let basmala = null;
    const ayahs = su.ayahs.map((a, i) => {
      let text = clean(a.text);
      let searchText = clean(simple.surahs[s].ayahs[i].text);
      if (i === 0 && su.number !== 1 && su.number !== 9) {
        const split = splitBasmala(text, basmalaU);
        if (!split.basmala) console.warn(`! surah ${su.number}: no basmala prefix found`);
        basmala = split.basmala;
        text = split.text;
        searchText = splitBasmala(searchText, basmalaS).text;
      }
      if (simple.surahs[s].ayahs[i].numberInSurah !== a.numberInSurah) throw new Error("misaligned search edition");
      const tr = {};
      TRANSLATIONS.forEach((t, k) => {
        const ta = translations[k].surahs[s].ayahs[i];
        if (ta.numberInSurah !== a.numberInSurah) throw new Error(`misaligned ${t.id}`);
        tr[t.id] = clean(ta.text);
      });
      search.push([su.number, a.numberInSurah, searchText, tr["en.sahih"], tr["id.indonesian"]]);
      total++;
      return {
        n: a.numberInSurah,
        g: a.number,
        juz: a.juz,
        page: a.page,
        sajda: Boolean(a.sajda),
        ar: text,
        translit: clean(translit.surahs[s].ayahs[i].text),
        tr,
      };
    });
    await writeFile(path.join(OUT, "surah", `${su.number}.json`), JSON.stringify({ ...meta, basmala, ayahs }));
  }

  if (total !== 6236) throw new Error(`Expected 6236 ayahs, got ${total}`);

  await writeFile(path.join(OUT, "surahs.json"), JSON.stringify(surahs));
  await writeFile(path.join(OUT, "search.json"), JSON.stringify(search));
  await writeFile(
    path.join(OUT, "sources.json"),
    JSON.stringify(
      {
        provider: { name: "AlQuran Cloud API", url: "https://alquran.cloud/api" },
        text: {
          edition: TEXT_EDITION,
          name: "Uthmani script (Hafs ʿan ʿĀṣim)",
          origin: "Tanzil Project",
          url: "https://tanzil.net",
          license: "Tanzil Quran Text License (CC BY 3.0) — verbatim copying permitted with attribution; text must not be changed.",
        },
        searchText: { edition: SEARCH_EDITION, origin: "Tanzil Project", purpose: "Search only (simple script, no diacritics)" },
        transliteration: { edition: TRANSLITERATION, name: "English transliteration (Tanzil)" },
        translations: TRANSLATIONS,
        fetchedAt: new Date().toISOString(),
        ayahCount: total,
      },
      null,
      2,
    ),
  );
  console.log(`done: ${total} ayahs → ${OUT}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
