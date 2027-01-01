#!/usr/bin/env node
/**
 * Builds the page-by-page mushaf (public/quran-data/mushaf/*.json and
 * src/lib/quran/mushafIndex.json).
 *
 * Only the LAYOUT (which word sits on which page and line of the 604-page
 * Madinah mushaf, 1405H edition) comes from the Quran.com API. The words
 * themselves are copied verbatim from TIBYAN's Tanzil snapshot in
 * public/quran-data/surah. Every word is compared with the layout source by its
 * consonants, and the script stops without writing anything if something does
 * not line up.
 *
 * Usage: node scripts/build-mushaf.mjs [cacheDir]
 * With a cacheDir, downloaded pages are kept there and reused.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const PAGES = 604;
const PAGES_PER_FILE = 20;
const DATA = path.join(process.cwd(), "public", "quran-data");
const OUT = path.join(DATA, "mushaf");
const INDEX = path.join(process.cwd(), "src", "lib", "quran", "mushafIndex.json");
const cacheDir = process.argv[2];

const LETTER = /[\u0621-\u063A\u0641-\u064A\u0671]/;
/** Letters only, with the alef and hamza forms that the two encodings write differently removed. */
const skeleton = (w) => w.replace(/[^\u0621-\u063A\u0641-\u064A\u0671]/g, "").replace(/[\u0621-\u0627\u0671\u0649\u064A]/g, "");

/** Splits an ayah into words. Pause, sajdah and rub marks written as separate tokens stay with their word. */
function toWords(text) {
  const out = [];
  let lead = "";
  for (const token of text.split(" ")) {
    if (LETTER.test(token)) {
      out.push(lead + token);
      lead = "";
    } else if (out.length) out[out.length - 1] += ` ${token}`;
    else lead += `${token} `;
  }
  if (lead || out.join(" ") !== text) throw new Error(`Could not split without changing the text: ${text}`);
  return out;
}

async function fetchPage(p) {
  const file = cacheDir && path.join(cacheDir, `v1-${p}.json`);
  if (file) {
    try {
      return JSON.parse(await readFile(file, "utf8"));
    } catch {}
  }
  const url = `https://api.quran.com/api/v4/verses/by_page/${p}?words=true&per_page=50&word_fields=text_uthmani,line_v1,v1_page`;
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (json.pagination?.total_pages > 1) throw new Error("unexpected second result page");
      const verses = json.verses.map((v) => ({ key: v.verse_key, rub: v.rub_el_hizb_number, words: v.words.filter((w) => w.char_type_name === "word").map((w) => [w.text_uthmani, w.v1_page, w.line_v1]), end: v.words.filter((w) => w.char_type_name === "end").map((w) => [w.v1_page, w.line_v1])[0] }));
      if (file) await writeFile(file, JSON.stringify(verses));
      return verses;
    } catch (e) {
      if (attempt === 5) throw new Error(`page ${p}: ${e.message}`);
      await new Promise((r) => setTimeout(r, attempt * 1000));
    }
  }
}

async function main() {
  if (cacheDir) await mkdir(cacheDir, { recursive: true });
  const surahs = await Promise.all(Array.from({ length: 114 }, async (_, i) => JSON.parse(await readFile(path.join(DATA, "surah", `${i + 1}.json`), "utf8"))));

  const layout = new Map();
  const todo = Array.from({ length: PAGES }, (_, i) => i + 1);
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      for (let p; (p = todo.shift()); ) for (const v of await fetchPage(p)) layout.set(v.key, v);
    }),
  );
  if (layout.size !== 6236) throw new Error(`Expected a layout for 6236 ayahs, got ${layout.size}`);

  // pages[p][line] = { s, runs: [[ayah, words[], endsHere]] } | { t: "surah" | "basmala", s }
  const pages = Array.from({ length: PAGES + 1 }, () => new Map());
  const starts = [];
  const juz = [];
  const surahPage = [];
  const rub = [];
  const problems = [];

  for (const s of surahs) {
    for (const a of s.ayahs) {
      const key = `${s.number}:${a.n}`;
      const src = layout.get(key);
      const words = toWords(a.ar);
      // The two sources join or split a few words differently (e.g. 2:181, 37:130), so words are matched in the smallest equal groups.
      const placed = [];
      let i = 0;
      let j = 0;
      while (i < words.length && j < src.words.length) {
        const [i0, j0] = [i, j];
        let ours = skeleton(words[i++]);
        let theirs = skeleton(src.words[j++][0]);
        while (ours !== theirs) {
          if (theirs.startsWith(ours) && i < words.length) ours += skeleton(words[i++]);
          else if (ours.startsWith(theirs) && j < src.words.length) theirs += skeleton(src.words[j++][0]);
          else break;
        }
        const [, p, l] = src.words[j0];
        if (ours !== theirs) problems.push(`${key} word ${i0 + 1}: ${words.slice(i0, i).join(" ")} / ${src.words.slice(j0, j).map((w) => w[0]).join(" ")}`);
        if (src.words.slice(j0, j).some((w) => w[1] !== p || w[2] !== l)) problems.push(`${key} word ${i0 + 1}: joined here but on two lines in the layout`);
        words.slice(i0, i).forEach((w) => placed.push([w, p, l]));
      }
      if (i !== words.length || j !== src.words.length) problems.push(`${key}: ${words.length} words here, ${src.words.length} in the layout`);
      const last = placed[placed.length - 1];
      const [endPage, endLine] = src.end;
      if (endPage !== last[1] || endLine < last[2] || endLine > last[2] + 1) problems.push(`${key}: its number is not next to its last word`);
      if (placed.some((x) => x[1] !== a.page)) problems.push(`${key}: page ${a.page} here, ${placed[0][1]}–${last[1]} in the layout`);

      if (!starts[a.page - 1]) starts[a.page - 1] = a.g;
      if (!juz[a.juz - 1]) juz[a.juz - 1] = a.page;
      if (a.n === 1) surahPage.push(a.page);
      if (!rub[src.rub - 1]) rub[src.rub - 1] = a.g;

      for (const [w, p, l] of placed) {
        if (!pages[p].has(l)) pages[p].set(l, { s: s.number, runs: [] });
        const line = pages[p].get(l);
        if (line.s !== s.number) problems.push(`page ${p} line ${l} mixes surahs`);
        const run = line.runs[line.runs.length - 1];
        if (run?.[0] === a.n) run[1].push(w);
        else line.runs.push([a.n, [w], 0]);
      }
      // An ayah's number may open the line after its last word.
      if (!pages[endPage].has(endLine)) pages[endPage].set(endLine, { s: s.number, runs: [] });
      const { runs } = pages[endPage].get(endLine);
      if (runs[runs.length - 1]?.[0] === a.n) runs[runs.length - 1][2] = 1;
      else runs.push([a.n, [], 1]);
    }
  }

  // Surah titles and basmalas are drawn on the lines left empty before a surah starts (sometimes at the foot of the previous page).
  for (const s of surahs) {
    let p = s.ayahs[0].page;
    let l = Math.min(...[...pages[p]].filter(([, x]) => x.s === s.number).map(([n]) => n));
    for (const t of s.basmala ? ["basmala", "surah"] : ["surah"]) {
      l--;
      if (l < 1) [p, l] = [p - 1, 15];
      if (l < 1 || p < 1 || pages[p].has(l)) problems.push(`surah ${s.number}: no free line for its ${t}`);
      else pages[p].set(l, { t, s: s.number, ...(t === "basmala" ? { text: s.basmala } : {}) });
    }
  }
  const lineCounts = {};
  for (let p = 1; p <= PAGES; p++) {
    const n = pages[p].size;
    (lineCounts[n] ??= []).push(p);
    for (let l = 1; l <= n; l++) if (!pages[p].has(l)) problems.push(`page ${p}: line ${l} is empty`);
  }
  console.log("lines per page:", Object.entries(lineCounts).map(([n, ps]) => `${n} → ${ps.length > 6 ? `${ps.length} pages` : `page ${ps.join(", ")}`}`).join("; "));
  if (rub.length !== 240 || juz.length !== 30 || surahPage.length !== 114 || starts.length !== PAGES) problems.push("incomplete index");
  if (problems.length) {
    console.error(problems.slice(0, 40).join("\n"));
    throw new Error(`${problems.length} problems; nothing was written`);
  }

  await mkdir(OUT, { recursive: true });
  for (let from = 1; from <= PAGES; from += PAGES_PER_FILE) {
    const list = [];
    for (let p = from; p < from + PAGES_PER_FILE && p <= PAGES; p++) list.push([...pages[p]].sort((a, b) => a[0] - b[0]).map(([, x]) => x));
    await writeFile(path.join(OUT, `${(from - 1) / PAGES_PER_FILE + 1}.json`), JSON.stringify({ from, pages: list }));
  }
  await writeFile(INDEX, `${JSON.stringify({ starts, juz, surahs: surahPage, rub, counts: surahs.map((s) => s.ayahCount) })}\n`);
  console.log(`done: ${PAGES} pages → ${OUT}`);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
