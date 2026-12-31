/**
 * Pure helpers for offline downloads (no browser APIs, unit-tested in
 * tests/offline.test.ts).
 */

/** Cache names shared with public/sw.js — keep them in sync. */
export const OFFLINE_CACHES = {
  static: "tibyan-static-v1",
  quran: "tibyan-quran-v1",
  pages: "tibyan-pages-v1",
  audio: "tibyan-audio-v1",
} as const;

export const OFFLINE_INDEX_KEY = "tibyan.offline.v1";

export interface DownloadEntry {
  surah: number;
  ayahs: number;
  /** Recitation stored with the surah, if any. */
  audio: boolean;
  reciter: string | null;
  /** Number of recitation files actually stored. */
  audioFiles: number;
  /** Bytes of the text and page data; audio is stored as opaque responses whose size the browser does not reveal. */
  bytes: number | null;
  at: string;
}

export type DownloadIndex = Record<string, DownloadEntry>;

function isEntry(v: unknown): v is DownloadEntry {
  if (!v || typeof v !== "object") return false;
  const e = v as Partial<DownloadEntry>;
  return Number.isInteger(e.surah) && (e.surah as number) >= 1 && (e.surah as number) <= 114 && typeof e.audio === "boolean" && typeof e.at === "string";
}

/** Parses the stored index, dropping anything malformed. */
export function parseIndex(raw: string | null): DownloadIndex {
  if (!raw) return {};
  try {
    const obj = JSON.parse(raw) as unknown;
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) return {};
    const out: DownloadIndex = {};
    for (const v of Object.values(obj as Record<string, unknown>)) {
      if (!isEntry(v)) continue;
      out[String(v.surah)] = {
        surah: v.surah,
        ayahs: Number.isInteger(v.ayahs) ? v.ayahs : 0,
        audio: v.audio,
        reciter: typeof v.reciter === "string" ? v.reciter : null,
        audioFiles: Number.isInteger(v.audioFiles) ? v.audioFiles : 0,
        bytes: typeof v.bytes === "number" ? v.bytes : null,
        at: v.at,
      };
    }
    return out;
  } catch {
    return {};
  }
}

/** Surah number from a cached `/quran-data/surah/{n}.json` URL. */
export function surahFromDataUrl(url: string): number | null {
  const m = /\/quran-data\/surah\/(\d{1,3})\.json(?:\?.*)?$/.exec(url);
  if (!m) return null;
  const n = Number(m[1]);
  return n >= 1 && n <= 114 ? n : null;
}

/** Surah number from a cached `/quran/{n}` page URL. */
export function surahFromPageUrl(url: string): number | null {
  const m = /\/quran\/(\d{1,3})\/?(?:[?#].*)?$/.exec(url);
  if (!m) return null;
  const n = Number(m[1]);
  return n >= 1 && n <= 114 ? n : null;
}

/**
 * Keeps only index entries whose text and page are still in Cache Storage
 * (the browser may evict caches, or the learner may clear site data).
 */
export function reconcileIndex(index: DownloadIndex, cachedText: Iterable<number>, cachedPages: Iterable<number>): { index: DownloadIndex; changed: boolean } {
  const text = new Set(cachedText);
  const pages = new Set(cachedPages);
  const out: DownloadIndex = {};
  let changed = false;
  for (const [k, e] of Object.entries(index)) {
    if (text.has(e.surah) && pages.has(e.surah)) out[k] = e;
    else changed = true;
  }
  return { index: out, changed };
}

const ASSET_RE = /\/_next\/static\/[A-Za-z0-9_\-./~%@+]+?\.(?:js|mjs|css|woff2?|ttf|otf|png|jpe?g|webp|avif|svg|ico)(?=[?"'\\\s)<>,;]|$)/g;

/**
 * Same-origin build assets referenced by a page's HTML (script/style tags,
 * preloads and chunk paths inside the inline RSC payload) or by a CSS file
 * (`url(...)` fonts). Returns absolute paths, de-duplicated, in order.
 */
export function extractStaticAssets(text: string): string[] {
  const seen = new Set<string>();
  for (const m of text.matchAll(ASSET_RE)) seen.add(m[0]);
  return [...seen];
}

/**
 * Build assets referenced by a CSS file through `url(...)` (fonts, images).
 * Turbopack emits relative URLs such as `url(../media/x.woff2)`, so they are
 * resolved against the stylesheet's own path. Only `/_next/static/` results are kept.
 */
export function extractCssAssets(css: string, cssPath: string): string[] {
  const base = new URL(cssPath, "http://x.invalid");
  const seen = new Set<string>();
  for (const m of css.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g)) {
    const raw = m[2].trim();
    if (!raw || raw.startsWith("data:") || raw.startsWith("#")) continue;
    let u: URL;
    try {
      u = new URL(raw, base);
    } catch {
      continue;
    }
    if (u.origin === base.origin && u.pathname.startsWith("/_next/static/")) seen.add(u.pathname);
  }
  return [...seen];
}

/** Global ayah numbers covered by a surah: `[first, last]`. */
export function globalAyahRange(ayahs: { g: number }[]): [number, number] | null {
  if (!ayahs.length) return null;
  let lo = Infinity;
  let hi = -Infinity;
  for (const a of ayahs) {
    lo = Math.min(lo, a.g);
    hi = Math.max(hi, a.g);
  }
  return [lo, hi];
}

/** Global ayah number from a CDN recitation URL (…/{reciter}/{g}.mp3). */
export function globalAyahFromAudioUrl(url: string): number | null {
  const m = /\/(\d{1,4})\.mp3(?:\?.*)?$/.exec(url);
  return m ? Number(m[1]) : null;
}

export function formatBytes(bytes: number, locale?: string): string {
  const units = ["B", "KB", "MB", "GB", "TB"];
  let v = bytes;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  const n = new Intl.NumberFormat(locale, { maximumFractionDigits: v < 10 && i > 0 ? 1 : 0 }).format(v);
  return `${n} ${units[i]}`;
}

/** Runs `task` over `items` with at most `limit` in flight. */
export async function mapLimit<T, R>(items: T[], limit: number, task: (item: T, i: number) => Promise<R>, signal?: AbortSignal): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
      const i = next++;
      out[i] = await task(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, worker));
  return out;
}
