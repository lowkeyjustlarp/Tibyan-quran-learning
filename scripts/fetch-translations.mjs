#!/usr/bin/env node
/**
 * Adds published translations to the snapshot, one small file per surah:
 *   public/quran-data/tr/{id}/{surah}.json  →  { t: [text per ayah], f?: { ayah: footnotes } }
 * Only editions with a named translator or publisher are listed. Text and
 * footnotes are stored as published; only markup, line breaks and an ayah number
 * repeated in front of the text ("2. …") are removed.
 *
 * Usage: node scripts/fetch-translations.mjs [id ...]
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const OUT = path.join(process.cwd(), "public", "quran-data");
const QURANENC = ["english_rwwad", "indonesian_sabiq", "indonesian_complex", "urdu_junagarhi", "turkish_rwwad", "french_rashid", "french_montada", "spanish_garcia", "spanish_montada_eu", "german_bubenheim", "german_rwwad", "japanese_saeedsato", "persian_ih", "bengali_rwwad", "hindi_omari", "portuguese_nasr", "dutch_center", "bosnian_rwwad", "bosnian_mihanovich", "swahili_rwwad", "swahili_barawani"];
const ALQURAN = ["ru.kuliev", "ru.abuadel", "ja.japanese", "zh.jian", "zh.mazhonggang", "fa.fooladvand", "bn.bengali", "hi.farooq", "pt.elhayek", "nl.siregar"];
const QURANCOM = { "ko.hamedchoi": 219 };

const counts = JSON.parse(await readFile(path.join(OUT, "surahs.json"), "utf8")).map((s) => s.ayahCount);
const clean = (t) => t.replace(/<sup[^>]*>.*?<\/sup>/g, "").replace(/<[^>]+>/g, "").replace(/\s*\r?\n\s*/g, " ").trim();

async function json(url, tries = 4) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(60_000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } catch (e) {
      if (i >= tries) throw new Error(`${url}: ${e.message}`);
      await new Promise((r) => setTimeout(r, 1500 * i));
    }
  }
}

async function save(id, surah, texts, notes = {}) {
  if (texts.length !== counts[surah - 1]) throw new Error(`${id} ${surah}: expected ${counts[surah - 1]} ayahs, got ${texts.length}`);
  const empty = texts.findIndex((t) => !t);
  if (empty >= 0) throw new Error(`${id} ${surah}:${empty + 1} is empty`);
  await writeFile(path.join(OUT, "tr", id, `${surah}.json`), JSON.stringify(Object.keys(notes).length ? { t: texts, f: notes } : { t: texts }));
}

async function quranEnc(id, versions) {
  for (let s = 1; s <= 114; s++) {
    const { result } = await json(`https://quranenc.com/api/v1/translation/sura/${id}/${s}`);
    result.forEach((r, i) => {
      if (Number(r.aya) !== i + 1) throw new Error(`${id} ${s}: ayahs out of order`);
    });
    const notes = {};
    for (const r of result) if (r.footnotes?.trim()) notes[r.aya] = clean(r.footnotes);
    await save(id, s, result.map((r) => clean(r.translation).replace(new RegExp(`^${r.aya}\\.\\s*`), "")), notes);
  }
  return { source: "QuranEnc.com", url: `https://quranenc.com/en/browse/${id}`, version: versions[id] };
}

async function alQuran(id) {
  const { data } = await json(`https://api.alquran.cloud/v1/quran/${id}`);
  for (const s of data.surahs) await save(id, s.number, s.ayahs.map((a) => clean(a.text)));
  return { source: "Tanzil / AlQuran Cloud", url: "https://tanzil.net/trans/" };
}

async function quranCom(id) {
  const { translations } = await json(`https://api.quran.com/api/v4/quran/translations/${QURANCOM[id]}`);
  let at = 0;
  for (let s = 1; s <= 114; s++) await save(id, s, translations.slice(at, (at += counts[s - 1])).map((r) => clean(r.text)));
  if (at !== translations.length) throw new Error(`${id}: unexpected length ${translations.length}`);
  return { source: "Quran.com API (Quran Foundation)", url: "https://quran.com" };
}

const all = [...QURANENC, ...ALQURAN, ...Object.keys(QURANCOM)];
const wanted = process.argv.length > 2 ? process.argv.slice(2) : all;
const versions = Object.fromEntries((await json("https://quranenc.com/api/v1/translations/list")).translations.map((t) => [t.key, t.version]));
const file = path.join(OUT, "tr", "sources.json");
const sources = JSON.parse(await readFile(file, "utf8").catch(() => "{}"));
const failed = [];
await Promise.all(
  wanted.map(async (id) => {
    try {
      if (!all.includes(id)) throw new Error("unknown edition");
      await mkdir(path.join(OUT, "tr", id), { recursive: true });
      const info = QURANENC.includes(id) ? await quranEnc(id, versions) : ALQURAN.includes(id) ? await alQuran(id) : await quranCom(id);
      sources[id] = { ...info, fetchedAt: new Date().toISOString().slice(0, 10) };
      console.log(`ok ${id}`);
    } catch (e) {
      failed.push(id);
      console.error(`FAILED ${id}: ${e.message}`);
    }
  }),
);
await writeFile(file, JSON.stringify(Object.fromEntries(Object.entries(sources).sort()), null, 2) + "\n");
process.exitCode = failed.length ? 1 : 0;
