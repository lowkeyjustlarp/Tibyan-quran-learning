/**
 * Private recitation recordings, kept only in this browser's IndexedDB.
 *
 * Recordings never leave the device: they are not uploaded, not part of the
 * learner's synced data and not included in the JSON export. Clearing site
 * data in the browser deletes them.
 *
 * The pure helpers at the top are browser-independent (and unit-tested); the
 * IndexedDB functions below them must only be called in the browser.
 */

export interface Recording {
  id: string;
  /** Passage key: `${surah}:${from}-${to}`. */
  key: string;
  surah: number;
  from: number;
  to: number;
  /** ISO timestamp. */
  createdAt: string;
  durationMs: number;
  mime: string;
  /** Bytes. */
  size: number;
  blob: Blob;
}

export type RecordingMeta = Omit<Recording, "blob">;

/** Longest single recording; the recorder stops automatically at this length. */
export const MAX_RECORDING_MS = 10 * 60 * 1000;

/** Preferred containers, best first. */
export const MIME_CANDIDATES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus", "audio/ogg"] as const;

/* ─── Pure helpers ─────────────────────────────────────────────────────── */

export function passageKey(surah: number, from: number, to: number): string {
  return `${surah}:${from}-${to}`;
}

/** First supported mime type, or "" to let the browser choose its default. */
export function pickMimeType(isSupported: (type: string) => boolean): string {
  for (const t of MIME_CANDIDATES) {
    try {
      if (isSupported(t)) return t;
    } catch {
      /* some browsers throw for unknown types */
    }
  }
  return "";
}

/** "m:ss" (or "h:mm:ss"), never negative. */
export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor((Number.isFinite(ms) ? ms : 0) / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

/** Localised size, e.g. "1.2 MB". */
export function formatBytes(bytes: number, locale = "en"): string {
  const b = Math.max(0, bytes || 0);
  const [value, unit] = b >= 1_000_000 ? [b / 1_000_000, "megabyte"] : b >= 1000 ? [b / 1000, "kilobyte"] : [b, "byte"];
  try {
    return new Intl.NumberFormat(locale, { style: "unit", unit, unitDisplay: "short", maximumFractionDigits: value < 10 && unit !== "byte" ? 1 : 0 }).format(value);
  } catch {
    return `${Math.round(value)} ${unit === "megabyte" ? "MB" : unit === "kilobyte" ? "KB" : "B"}`;
  }
}

export interface PassageGroup<R extends RecordingMeta = RecordingMeta> {
  key: string;
  surah: number;
  from: number;
  to: number;
  items: R[];
  bytes: number;
}

/** Groups recordings by passage (Quran order), newest recording first within each group. */
export function groupByPassage<R extends RecordingMeta>(recs: R[]): PassageGroup<R>[] {
  const map = new Map<string, PassageGroup<R>>();
  for (const r of recs) {
    let g = map.get(r.key);
    if (!g) map.set(r.key, (g = { key: r.key, surah: r.surah, from: r.from, to: r.to, items: [], bytes: 0 }));
    g.items.push(r);
    g.bytes += r.size || 0;
  }
  const groups = [...map.values()];
  for (const g of groups) g.items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return groups.sort((a, b) => a.surah - b.surah || a.from - b.from || a.to - b.to);
}

export type MicErrorKind = "denied" | "noDevice" | "inUse" | "insecure" | "other";

/** Maps a getUserMedia / MediaRecorder failure to a message category. */
export function classifyMicError(err: unknown): MicErrorKind {
  const name = (err as { name?: string } | null)?.name ?? "";
  switch (name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
      return "denied";
    case "SecurityError":
      return "insecure";
    case "NotFoundError":
    case "DevicesNotFoundError":
    case "OverconstrainedError":
      return "noDevice";
    case "NotReadableError":
    case "TrackStartError":
    case "AbortError":
      return "inUse";
    default:
      return "other";
  }
}

/** Whether this browser can record audio at all. */
export function isRecordingSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.MediaRecorder !== "undefined" &&
    typeof navigator !== "undefined" &&
    !!navigator.mediaDevices &&
    typeof navigator.mediaDevices.getUserMedia === "function" &&
    typeof indexedDB !== "undefined"
  );
}

/* ─── IndexedDB store ──────────────────────────────────────────────────── */

const DB_NAME = "tibyan-recordings";
const STORE = "recordings";
const CHANGE_EVENT = "tibyan-recordings-change";

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("IndexedDB is not available"));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" }).createIndex("key", "key", { unique: false });
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => reject(req.error ?? new Error("Could not open recordings storage"));
    req.onblocked = () => reject(new Error("Recordings storage is blocked by another tab"));
  });
  dbPromise.catch(() => {
    dbPromise = null;
  });
  return dbPromise;
}

function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return openDb().then(
    (db) =>
      new Promise<T | undefined>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const req = fn(tx.objectStore(STORE));
        tx.oncomplete = () => resolve(req ? req.result : undefined);
        tx.onerror = () => reject(tx.error ?? new Error("Recordings storage error"));
        tx.onabort = () => reject(tx.error ?? new Error("Recordings storage transaction aborted"));
      }),
  );
}

function notify() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Subscribe to additions/deletions made anywhere on this page. Returns an unsubscribe function. */
export function onRecordingsChange(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(CHANGE_EVENT, cb);
  return () => window.removeEventListener(CHANGE_EVENT, cb);
}

/** All recordings (or those of one passage), newest first. */
export async function listRecordings(key?: string): Promise<Recording[]> {
  const rows = await run<Recording[]>("readonly", (s) => (key ? s.index("key").getAll(key) : s.getAll()));
  return (rows ?? []).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getRecording(id: string): Promise<Recording | null> {
  return ((await run<Recording>("readonly", (s) => s.get(id))) as Recording | undefined) ?? null;
}

function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function addRecording(rec: Omit<Recording, "id" | "key" | "size" | "createdAt"> & Partial<Pick<Recording, "id" | "createdAt">>): Promise<Recording> {
  const full: Recording = {
    ...rec,
    id: rec.id ?? newId(),
    key: passageKey(rec.surah, rec.from, rec.to),
    createdAt: rec.createdAt ?? new Date().toISOString(),
    size: rec.blob.size,
  };
  await run("readwrite", (s) => s.put(full));
  notify();
  return full;
}

export async function deleteRecording(id: string): Promise<void> {
  await run("readwrite", (s) => s.delete(id));
  notify();
}

export async function deleteAllRecordings(): Promise<void> {
  await run("readwrite", (s) => s.clear());
  notify();
}

/** Number of recordings and total bytes stored. */
export async function recordingsUsage(): Promise<{ count: number; bytes: number }> {
  const all = await listRecordings();
  return { count: all.length, bytes: all.reduce((n, r) => n + (r.size || 0), 0) };
}
