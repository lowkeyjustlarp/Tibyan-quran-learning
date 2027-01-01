"use client";
import { useSyncExternalStore } from "react";
import { MUSHAF_FILES, mushafFilePath } from "@/lib/quran/mushaf";
import { audioUrl } from "@/lib/quran/sources";
import { EXTRA_TRANSLATIONS, extraTranslationPath, isExtraTranslation, type SurahData, type TranslationId } from "@/lib/quran/types";
import {
  OFFLINE_CACHES,
  OFFLINE_INDEX_KEY,
  extractCssAssets,
  extractStaticAssets,
  globalAyahFromAudioUrl,
  globalAyahRange,
  mapLimit,
  parseIndex,
  reconcileIndex,
  surahFromDataUrl,
  surahFromPageUrl,
  type DownloadEntry,
  type DownloadIndex,
} from "./helpers";

/**
 * Offline download manager. Uses the Cache Storage API directly, so it works
 * before the service worker is active; the service worker (public/sw.js) then
 * serves these caches when the network is unavailable.
 *
 * A download stores: the verified surah JSON, the surah page HTML and the build
 * assets it references, the pages needed for review (dashboard, revision,
 * memorisation, journal, vocabulary…), and — optionally — the recitation of
 * every ayah for the learner's reciter. Audio comes from a CDN without CORS,
 * so it is stored as opaque responses: the browser hides their size and may
 * count them against storage with padding, and some browsers refuse to play
 * opaque cached media.
 */

export type { DownloadEntry } from "./helpers";

export type DownloadPhase = "text" | "page" | "audio" | "done";
export interface DownloadProgress {
  phase: DownloadPhase;
  done: number;
  total: number;
}

export interface DownloadOptions {
  includeAudio?: boolean;
  reciter?: string;
  /** The translation the learner reads; stored too when it is not part of the surah file. */
  translation?: TranslationId;
  onProgress?: (p: DownloadProgress) => void;
  signal?: AbortSignal;
}

/** Pages that make memorisation practice, revision and the journal usable offline. */
export const CORE_PAGES = ["/dashboard", "/quran", "/mushaf", "/revision", "/memorize", "/connect", "/journal", "/vocabulary", "/progress", "/report", "/focus", "/offline"] as const;

export const offlineSupported = () => typeof window !== "undefined" && "caches" in window && typeof caches?.open === "function";

/* ---------- index (localStorage) with a subscribable snapshot ---------- */

const listeners = new Set<() => void>();
let snapshot: DownloadIndex | null = null;
const EMPTY: DownloadIndex = {};

function readIndex(): DownloadIndex {
  if (typeof window === "undefined") return EMPTY;
  if (snapshot) return snapshot;
  try {
    snapshot = parseIndex(localStorage.getItem(OFFLINE_INDEX_KEY));
  } catch {
    snapshot = {};
  }
  return snapshot;
}

function writeIndex(next: DownloadIndex) {
  snapshot = next;
  try {
    localStorage.setItem(OFFLINE_INDEX_KEY, JSON.stringify(next));
  } catch {}
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === OFFLINE_INDEX_KEY) {
      snapshot = null;
      cb();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

/** Reactive view of the download index. Empty during server render. */
export function useDownloads(): DownloadIndex {
  return useSyncExternalStore(subscribe, readIndex, () => EMPTY);
}

export function listDownloads(): DownloadEntry[] {
  return Object.values(readIndex()).sort((a, b) => a.surah - b.surah);
}

export function isDownloaded(n: number): boolean {
  return Boolean(readIndex()[String(n)]);
}

/* ---------- storage ---------- */

export interface StorageInfo {
  usage: number | null;
  quota: number | null;
  persisted: boolean | null;
}

export async function estimateStorage(): Promise<StorageInfo> {
  const s = typeof navigator !== "undefined" ? navigator.storage : undefined;
  const [est, persisted] = await Promise.all([s?.estimate ? s.estimate().catch(() => null) : null, s?.persisted ? s.persisted().catch(() => null) : null]);
  return { usage: est?.usage ?? null, quota: est?.quota ?? null, persisted };
}

async function requestPersistence() {
  try {
    if (navigator.storage?.persisted && !(await navigator.storage.persisted())) await navigator.storage.persist?.();
  } catch {}
}

/* ---------- caching primitives ---------- */

async function cacheSameOrigin(cache: Cache, path: string, opts: { refresh?: boolean; signal?: AbortSignal } = {}): Promise<Response | null> {
  const key = new Request(new URL(path, location.origin).href);
  if (!opts.refresh) {
    const hit = await cache.match(key);
    if (hit) return hit;
  }
  const res = await fetch(key.url, { credentials: "same-origin", cache: "no-cache", signal: opts.signal });
  if (!res.ok || res.redirected) throw new Error(`${path}: HTTP ${res.status}`);
  await cache.put(key, res.clone());
  return res;
}

const sizeOf = (res: Response | null) => {
  const n = Number(res?.headers.get("content-length"));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/** Caches an HTML page under its path plus every build asset it references (and fonts referenced by its CSS). */
async function cachePage(path: string, signal?: AbortSignal): Promise<number> {
  const [pages, statics] = await Promise.all([caches.open(OFFLINE_CACHES.pages), caches.open(OFFLINE_CACHES.static)]);
  const res = await cacheSameOrigin(pages, path, { refresh: true, signal });
  const html = res ? await res.clone().text() : "";
  let bytes = html.length;
  const assets = extractStaticAssets(html);
  const fonts = new Set<string>();
  await mapLimit(
    assets,
    6,
    async (a) => {
      try {
        const r = await cacheSameOrigin(statics, a, { signal });
        bytes += sizeOf(r);
        if (a.endsWith(".css") && r) extractCssAssets(await r.clone().text(), a).forEach((f) => fonts.add(f));
      } catch {
        // A missing optional chunk should not fail the whole download.
      }
    },
    signal,
  );
  await mapLimit(
    [...fonts].filter((a) => !assets.includes(a)),
    6,
    async (a) => {
      try {
        bytes += sizeOf(await cacheSameOrigin(statics, a, { signal }));
      } catch {}
    },
    signal,
  );
  return bytes;
}

/** The core pages are refreshed at most once per page load (they share assets with every surah page). */
let corePages: Promise<number> | null = null;
function cacheCorePages(signal?: AbortSignal): Promise<number> {
  if (!corePages) {
    corePages = (async () => {
      let bytes = 0;
      for (const p of CORE_PAGES) {
        try {
          bytes += await cachePage(p, signal);
        } catch {}
      }
      return bytes;
    })();
    corePages.catch(() => (corePages = null));
  }
  return corePages;
}

async function cacheAudio(surah: SurahData, reciter: string, onEach: () => void, signal?: AbortSignal): Promise<number> {
  const cache = await caches.open(OFFLINE_CACHES.audio);
  let stored = 0;
  await mapLimit(
    surah.ayahs,
    4,
    async (a) => {
      const url = audioUrl(reciter, a.g);
      try {
        if (!(await cache.match(url))) {
          // The CDN sends no CORS headers: store the opaque response as-is.
          const res = await fetch(url, { mode: "no-cors", signal });
          if (res.type === "opaque" || res.ok) await cache.put(url, res);
          else throw new Error(String(res.status));
        }
        stored++;
      } catch (e) {
        if ((e as Error).name === "AbortError") throw e;
      } finally {
        onEach();
      }
    },
    signal,
  );
  return stored;
}

/* ---------- public API ---------- */

export async function downloadSurah(n: number, opts: DownloadOptions = {}): Promise<DownloadEntry> {
  if (!offlineSupported()) throw new Error("Offline storage is not supported in this browser.");
  if (!Number.isInteger(n) || n < 1 || n > 114) throw new Error("Surah number must be between 1 and 114.");
  const { includeAudio = false, reciter, translation, onProgress, signal } = opts;
  if (!Object.keys(readIndex()).length) await requestPersistence();

  const quranCache = await caches.open(OFFLINE_CACHES.quran);
  onProgress?.({ phase: "text", done: 0, total: 1 });
  const textRes = await cacheSameOrigin(quranCache, `/quran-data/surah/${n}.json`, { signal });
  await cacheSameOrigin(quranCache, "/quran-data/surahs.json", { signal }).catch(() => null);
  const surah = (await textRes!.clone().json()) as SurahData;
  let bytes = sizeOf(textRes);
  if (translation && isExtraTranslation(translation)) bytes += sizeOf(await cacheSameOrigin(quranCache, `/quran-data/${extraTranslationPath(translation, n)}`, { signal }));

  onProgress?.({ phase: "page", done: 0, total: 1 });
  bytes += await cachePage(`/quran/${n}`, signal);
  await cacheCorePages(signal);

  let audioFiles = 0;
  const audio = includeAudio && Boolean(reciter);
  if (audio && reciter) {
    let done = 0;
    const total = surah.ayahs.length;
    onProgress?.({ phase: "audio", done, total });
    audioFiles = await cacheAudio(surah, reciter, () => onProgress?.({ phase: "audio", done: ++done, total }), signal);
  }
  const prev = readIndex()[String(n)];
  if (prev?.audio && prev.reciter && prev.reciter !== reciter) await removeAudio(surah, prev.reciter);
  else if (prev?.audio && !audio && prev.reciter) await removeAudio(surah, prev.reciter);

  const entry: DownloadEntry = { surah: n, ayahs: surah.ayahCount ?? surah.ayahs.length, audio: audio && audioFiles > 0, reciter: audio && audioFiles > 0 ? reciter! : null, audioFiles, bytes, at: new Date().toISOString() };
  writeIndex({ ...readIndex(), [String(n)]: entry });
  onProgress?.({ phase: "done", done: 1, total: 1 });
  return entry;
}

/** Saves all pages of the mushaf and the page that shows them. */
export async function downloadMushaf(onProgress: (done: number, total: number) => void, signal?: AbortSignal): Promise<void> {
  if (!offlineSupported()) throw new Error("Offline storage is not supported in this browser.");
  await requestPersistence();
  const cache = await caches.open(OFFLINE_CACHES.quran);
  const files = ["/quran-data/surahs.json", ...Array.from({ length: MUSHAF_FILES }, (_, i) => mushafFilePath(i + 1))];
  let done = 0;
  await mapLimit(
    files,
    4,
    async (f) => {
      await cacheSameOrigin(cache, f, { signal });
      onProgress(++done, files.length);
    },
    signal,
  );
  await cachePage("/mushaf", signal);
}

/** True when every page of the mushaf and its screen are stored on this device. */
export async function isMushafDownloaded(): Promise<boolean> {
  if (!offlineSupported()) return false;
  const [cache, pages] = await Promise.all([caches.open(OFFLINE_CACHES.quran), caches.open(OFFLINE_CACHES.pages)]);
  const hits = await Promise.all([pages.match("/mushaf"), ...Array.from({ length: MUSHAF_FILES }, (_, i) => cache.match(mushafFilePath(i + 1)))]);
  return hits.every(Boolean);
}

async function removeAudio(surah: SurahData, reciter: string | null) {
  const cache = await caches.open(OFFLINE_CACHES.audio);
  const range = globalAyahRange(surah.ayahs);
  if (!range) return;
  const keys = await cache.keys();
  await Promise.all(
    keys
      .filter((k) => {
        const g = globalAyahFromAudioUrl(k.url);
        return g != null && g >= range[0] && g <= range[1] && (!reciter || k.url.includes(`/${reciter}/`));
      })
      .map((k) => cache.delete(k)),
  );
}

/** Removes a downloaded surah's page, text and recitation from this device. */
export async function removeSurah(n: number): Promise<void> {
  if (offlineSupported()) {
    const quranCache = await caches.open(OFFLINE_CACHES.quran);
    const textKey = `/quran-data/surah/${n}.json`;
    const cached = await quranCache.match(textKey);
    if (cached) {
      try {
        await removeAudio((await cached.json()) as SurahData, null);
      } catch {}
    }
    await quranCache.delete(textKey);
    await Promise.all(EXTRA_TRANSLATIONS.map((id) => quranCache.delete(`/quran-data/${extraTranslationPath(id, n)}`)));
    const pages = await caches.open(OFFLINE_CACHES.pages);
    await pages.delete(`/quran/${n}`);
  }
  const next = { ...readIndex() };
  delete next[String(n)];
  writeIndex(next);
}

/** Drops index entries whose cached data the browser has evicted. */
export async function reconcileDownloads(): Promise<DownloadEntry[]> {
  if (!offlineSupported()) return listDownloads();
  const [quranCache, pages] = await Promise.all([caches.open(OFFLINE_CACHES.quran), caches.open(OFFLINE_CACHES.pages)]);
  const [textKeys, pageKeys] = await Promise.all([quranCache.keys(), pages.keys()]);
  const text = textKeys.map((k) => surahFromDataUrl(k.url)).filter((x): x is number => x != null);
  const pageNums = pageKeys.map((k) => surahFromPageUrl(k.url)).filter((x): x is number => x != null);
  const { index, changed } = reconcileIndex(readIndex(), text, pageNums);
  if (changed) writeIndex(index);
  return listDownloads();
}

/** Surahs whose text is cached (downloaded, or opened while online and kept by the service worker). */
export async function cachedSurahs(): Promise<number[]> {
  if (!offlineSupported()) return [];
  const keys = await (await caches.open(OFFLINE_CACHES.quran)).keys();
  return keys
    .map((k) => surahFromDataUrl(k.url))
    .filter((x): x is number => x != null)
    .sort((a, b) => a - b);
}

/** Downloads every surah the learner is reviewing so practice and revision work offline. */
export async function downloadForRevision(
  surahNumbers: number[],
  opts: Omit<DownloadOptions, "onProgress"> & { onProgress?: (p: { surah: number; index: number; count: number; progress: DownloadProgress }) => void } = {},
): Promise<{ ok: number[]; failed: number[] }> {
  const list = [...new Set(surahNumbers.filter((n) => Number.isInteger(n) && n >= 1 && n <= 114))].sort((a, b) => a - b);
  const ok: number[] = [];
  const failed: number[] = [];
  for (let i = 0; i < list.length; i++) {
    const surah = list[i];
    // Never drop recitation the learner already downloaded for this surah.
    const prev = readIndex()[String(surah)];
    const keepAudio = Boolean(prev?.audio && prev.reciter && (!opts.includeAudio || prev.reciter === opts.reciter));
    try {
      await downloadSurah(surah, {
        ...opts,
        includeAudio: opts.includeAudio || keepAudio,
        reciter: opts.includeAudio ? opts.reciter : keepAudio ? prev!.reciter! : opts.reciter,
        onProgress: (progress) => opts.onProgress?.({ surah, index: i, count: list.length, progress }),
      });
      ok.push(surah);
    } catch (e) {
      if ((e as Error).name === "AbortError") throw e;
      failed.push(surah);
    }
  }
  return { ok, failed };
}
