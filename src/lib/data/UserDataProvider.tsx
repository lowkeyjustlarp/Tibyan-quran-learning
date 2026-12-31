"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import { firestore, isFirebaseConfigured } from "@/lib/firebase";
import { useToast } from "@/components/Toast";
import { msg } from "@/lib/messages";
import { uiMessages } from "@/messages/ui";
import { FirestoreStore } from "./firestoreStore";
import { LocalStore, MemoryStorage } from "./localStore";
import type { UserStore } from "./store";
import {
  defaultPreferences,
  emptyUserData,
  passageId,
  uid,
  type CollectionName,
  type Mistake,
  type Collections,
  type MemoStatus,
  type Passage,
  type PracticeMode,
  type Preferences,
  type Profile,
  type Rating,
  type StudySession,
  type UserData,
} from "./types";
import { newSrs, postpone, rescheduleTo, schedule } from "@/lib/srs";
import { addOccurrence, mistakeId } from "@/lib/mistakes";
import { applyLanguage, applyPalette, applyTheme } from "@/lib/theme";
import { applyMotion } from "@/lib/motion";

export type DataStatus = "idle" | "loading" | "ready" | "error";

export interface PracticeResult {
  surah: number;
  from: number;
  to: number;
  mode: PracticeMode;
  minutes: number;
  status: MemoStatus;
  confidence: number | null;
  resumeAyah: number;
}

interface UserDataValue {
  status: DataStatus;
  error: string | null;
  storeKind: UserStore["kind"] | null;
  prefs: Preferences;
  data: UserData;
  reload(): void;
  updatePrefs(patch: Partial<Preferences>): Promise<void>;
  put<C extends CollectionName>(c: C, item: Collections[C]): Promise<void>;
  remove(c: CollectionName, id: string): Promise<void>;
  logSession(s: Omit<StudySession, "id" | "at"> & { at?: string }): Promise<StudySession>;
  savePractice(r: PracticeResult): Promise<Passage>;
  savePosition(surah: number, from: number, to: number, ayah: number, mode: PracticeMode): void;
  reviewPassage(id: string, rating: Rating, minutes: number): Promise<Passage | null>;
  postponePassage(id: string, days: number): Promise<void>;
  reschedulePassage(id: string, date: Date): Promise<void>;
  reviewVocab(id: string, rating: Rating): Promise<void>;
  toggleBookmark(surah: number, ayah: number): Promise<boolean>;
  /** Records a forgotten word or a difficult ayah (adds one occurrence). */
  recordMistake(m: { kind: Mistake["kind"]; surah: number; ayah: number; wordIndex?: number | null; word?: string | null; source: Mistake["source"] }): Promise<void>;
  /** Removes a weak point once the learner feels it is resolved. */
  clearMistake(id: string): Promise<void>;
  exportData(): { profile: Profile | null; data: UserData; exportedAt: string; storage: string };
  deleteAllData(): Promise<void>;
  /** Copies guest progress into the signed-in account (used right after sign-up). */
  importGuestData(): Promise<boolean>;
  guestHasData(): boolean;
}

const Ctx = createContext<UserDataValue | null>(null);

function browserStorage() {
  try {
    const k = "__tibyan_probe";
    localStorage.setItem(k, "1");
    localStorage.removeItem(k);
    return localStorage;
  } catch {
    return new MemoryStorage();
  }
}

export function UserDataProvider({ children }: { children: ReactNode }) {
  const { status: authStatus, user } = useAuth();
  const toast = useToast();
  const [status, setStatus] = useState<DataStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [data, setData] = useState<UserData>(emptyUserData);
  const [reloadTick, setReloadTick] = useState(0);
  const storeRef = useRef<UserStore | null>(null);
  const [storeKind, setStoreKind] = useState<UserStore["kind"] | null>(null);
  const dataRef = useRef(data);
  const profileRef = useRef(profile);
  useEffect(() => {
    dataRef.current = data;
  }, [data]);
  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);
  const positionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let alive = true;
    if (authStatus === "loading") return;
    if (authStatus === "signedOut") {
      storeRef.current = null;
      // Resetting in response to sign-out is the intended effect here.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStoreKind(null);
      setProfile(null);
      setData(emptyUserData());
      setStatus("idle");
      return;
    }
    const store: UserStore =
      authStatus === "user" && user && isFirebaseConfigured ? new FirestoreStore(firestore(), user.uid) : new LocalStore(browserStorage());
    storeRef.current = store;
    if (store instanceof FirestoreStore) {
      // Offline writes resolve locally; a later server rejection is reported here.
      store.onError = (e) => toast(msg(uiMessages, document.documentElement.lang, "notSaved", { reason: e instanceof Error ? e.message : msg(uiMessages, document.documentElement.lang, "storageError") }), "error");
    }
    setStoreKind(store.kind);
    setStatus("loading");
    setError(null);
    (async () => {
      try {
        let p = await store.loadProfile();
        if (!p) {
          const now = new Date().toISOString();
          p = { prefs: { ...defaultPreferences(), displayName: user?.displayName ?? "" }, createdAt: now, updatedAt: now };
          await store.saveProfile(p);
        }
        p = { ...p, prefs: { ...defaultPreferences(), ...p.prefs } };
        const d = await store.loadAll();
        if (!alive) return;
        setProfile(p);
        setData(d);
        applyTheme(p.prefs.theme);
        applyPalette(p.prefs.palette);
        applyLanguage(p.prefs.uiLang);
        applyMotion(p.prefs.reduceMotion);
        setStatus("ready");
      } catch (e) {
        if (!alive) return;
        console.error("[tibyan] failed to load user data", e);
        setError(e instanceof Error ? e.message : msg(uiMessages, document.documentElement.lang, "loadFailed"));
        setStatus("error");
      }
    })();
    return () => {
      alive = false;
      if (store instanceof FirestoreStore) store.dispose();
    };
  }, [authStatus, user, reloadTick, toast]);

  const fail = useCallback(
    (e: unknown) => {
      console.error("[tibyan] save failed", e);
      const lang = typeof document !== "undefined" ? document.documentElement.lang : "en";
      toast(msg(uiMessages, lang, "notSaved", { reason: e instanceof Error ? e.message : msg(uiMessages, lang, "storageError") }), "error");
      throw e;
    },
    [toast],
  );

  const requireStore = () => {
    if (!storeRef.current) throw new Error("No active learner session.");
    return storeRef.current;
  };

  const put = useCallback(
    async <C extends CollectionName>(c: C, item: Collections[C]) => {
      const id = (item as { id: string }).id;
      setData((d) => {
        const list = d[c] as { id: string }[];
        const i = list.findIndex((x) => x.id === id);
        const next = i >= 0 ? list.map((x) => (x.id === id ? item : x)) : [...list, item];
        const updated = { ...d, [c]: next };
        dataRef.current = updated;
        return updated;
      });
      try {
        await requireStore().put(c, item);
      } catch (e) {
        fail(e);
      }
    },
    [fail],
  );

  const remove = useCallback(
    async (c: CollectionName, id: string) => {
      setData((d) => ({ ...d, [c]: (d[c] as { id: string }[]).filter((x) => x.id !== id) }));
      try {
        await requireStore().remove(c, id);
      } catch (e) {
        fail(e);
      }
    },
    [fail],
  );

  const updatePrefs = useCallback(
    async (patch: Partial<Preferences>) => {
      const cur = profileRef.current;
      if (!cur) return;
      const next: Profile = { ...cur, prefs: { ...cur.prefs, ...patch }, updatedAt: new Date().toISOString() };
      setProfile(next);
      profileRef.current = next;
      if (patch.theme) applyTheme(patch.theme);
      if (patch.palette) applyPalette(patch.palette);
      if (patch.uiLang) applyLanguage(patch.uiLang);
      if (patch.reduceMotion !== undefined) applyMotion(patch.reduceMotion);
      try {
        await requireStore().saveProfile(next);
      } catch (e) {
        fail(e);
      }
    },
    [fail],
  );

  const logSession = useCallback(
    async (s: Omit<StudySession, "id" | "at"> & { at?: string }) => {
      const session: StudySession = { ...s, id: uid(), at: s.at ?? new Date().toISOString(), minutes: Math.max(0, Math.round(s.minutes)) };
      await put("sessions", session);
      return session;
    },
    [put],
  );

  const savePractice = useCallback(
    async (r: PracticeResult) => {
      const id = passageId(r.surah, r.from, r.to);
      const now = new Date();
      const existing = dataRef.current.passages.find((p) => p.id === id);
      const passage: Passage = {
        id,
        surah: r.surah,
        from: r.from,
        to: r.to,
        status: r.status,
        confidence: r.confidence,
        practiceCount: (existing?.practiceCount ?? 0) + 1,
        lastMode: r.mode,
        resumeAyah: r.resumeAyah,
        // Entering the revision queue: first review tomorrow. Existing schedules are kept.
        srs: existing?.srs ?? newSrs(now),
        createdAt: existing?.createdAt ?? now.toISOString(),
        updatedAt: now.toISOString(),
      };
      await put("passages", passage);
      await logSession({ type: "memorize", surah: r.surah, from: r.from, to: r.to, ayahs: r.to - r.from + 1, minutes: r.minutes, mode: r.mode });
      return passage;
    },
    [put, logSession],
  );

  const savePosition = useCallback(
    (surah: number, from: number, to: number, ayah: number, mode: PracticeMode) => {
      const existing = dataRef.current.passages.find((p) => p.id === passageId(surah, from, to));
      if (!existing) return; // position for brand-new passages is saved when the session is saved
      if (positionTimer.current) clearTimeout(positionTimer.current);
      positionTimer.current = setTimeout(() => {
        put("passages", { ...existing, resumeAyah: ayah, lastMode: mode, updatedAt: new Date().toISOString() }).catch(() => {});
      }, 1500);
    },
    [put],
  );

  const reviewPassage = useCallback(
    async (id: string, rating: Rating, minutes: number) => {
      const p = dataRef.current.passages.find((x) => x.id === id);
      if (!p) return null;
      const now = new Date();
      const prevInterval = p.srs?.interval ?? 0;
      const srs = schedule(p.srs, rating, now);
      const statusFromRating: Record<Rating, MemoStatus> = { difficult: "difficult", challenging: "learning", good: p.status === "mastered" ? "mastered" : "familiar", easy: srs.interval >= 21 ? "mastered" : "familiar" };
      const next: Passage = { ...p, srs, status: statusFromRating[rating], updatedAt: now.toISOString() };
      await put("passages", next);
      await put("reviews", { id: uid(), passageId: id, kind: "passage", rating, at: now.toISOString(), prevInterval, nextInterval: srs.interval, nextDue: srs.due });
      await logSession({ type: "review", surah: p.surah, from: p.from, to: p.to, ayahs: p.to - p.from + 1, minutes, mode: null });
      return next;
    },
    [put, logSession],
  );

  const postponePassage = useCallback(
    async (id: string, days: number) => {
      const p = dataRef.current.passages.find((x) => x.id === id);
      if (!p?.srs) return;
      await put("passages", { ...p, srs: postpone(p.srs, days), updatedAt: new Date().toISOString() });
    },
    [put],
  );

  const reschedulePassage = useCallback(
    async (id: string, date: Date) => {
      const p = dataRef.current.passages.find((x) => x.id === id);
      if (!p) return;
      await put("passages", { ...p, srs: rescheduleTo(p.srs ?? newSrs(), date), updatedAt: new Date().toISOString() });
    },
    [put],
  );

  const reviewVocab = useCallback(
    async (id: string, rating: Rating) => {
      const w = dataRef.current.vocab.find((x) => x.id === id);
      if (!w) return;
      const now = new Date();
      const srs = schedule(w.srs, rating, now);
      await put("vocab", { ...w, srs });
      await put("reviews", { id: uid(), passageId: id, kind: "vocab", rating, at: now.toISOString(), prevInterval: w.srs?.interval ?? 0, nextInterval: srs.interval, nextDue: srs.due });
    },
    [put],
  );

  const toggleBookmark = useCallback(
    async (surah: number, ayah: number) => {
      const id = `${surah}:${ayah}`;
      if (dataRef.current.bookmarks.some((b) => b.id === id)) {
        await remove("bookmarks", id);
        return false;
      }
      await put("bookmarks", { id, surah, ayah, note: "", createdAt: new Date().toISOString() });
      return true;
    },
    [put, remove],
  );

  const recordMistake = useCallback(
    async (m: { kind: Mistake["kind"]; surah: number; ayah: number; wordIndex?: number | null; word?: string | null; source: Mistake["source"] }) => {
      const id = mistakeId(m.surah, m.ayah, m.kind === "word" ? (m.wordIndex ?? null) : null);
      await put("mistakes", addOccurrence(dataRef.current.mistakes.find((x) => x.id === id), m));
    },
    [put],
  );

  const clearMistake = useCallback((id: string) => remove("mistakes", id), [remove]);

  const exportData = useCallback(
    () => ({ profile: profileRef.current, data: dataRef.current, exportedAt: new Date().toISOString(), storage: storeRef.current?.kind ?? "none" }),
    [],
  );

  const deleteAllData = useCallback(async () => {
    await requireStore().clearAll();
    setData(emptyUserData());
    setProfile(null);
  }, []);

  const guestHasData = useCallback(() => {
    try {
      return new LocalStore(browserStorage()).hasData();
    } catch {
      return false;
    }
  }, []);

  const importGuestData = useCallback(async () => {
    const store = storeRef.current;
    if (!(store instanceof FirestoreStore)) return false;
    const local = new LocalStore(browserStorage());
    if (!local.hasData()) return false;
    const [p, d] = await Promise.all([local.loadProfile(), local.loadAll()]);
    await store.importAll(d, p);
    await local.clearAll();
    setReloadTick((t) => t + 1);
    return true;
  }, []);

  const value = useMemo<UserDataValue>(
    () => ({
      status,
      error,
      storeKind,
      prefs: profile?.prefs ?? defaultPreferences(),
      data,
      reload: () => setReloadTick((t) => t + 1),
      updatePrefs,
      put,
      remove,
      logSession,
      savePractice,
      savePosition,
      reviewPassage,
      postponePassage,
      reschedulePassage,
      reviewVocab,
      toggleBookmark,
      recordMistake,
      clearMistake,
      exportData,
      deleteAllData,
      importGuestData,
      guestHasData,
    }),
    [status, error, storeKind, profile, data, updatePrefs, put, remove, logSession, savePractice, savePosition, reviewPassage, postponePassage, reschedulePassage, reviewVocab, toggleBookmark, recordMistake, clearMistake, exportData, deleteAllData, importGuestData, guestHasData],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useUserData() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useUserData must be used inside UserDataProvider");
  return ctx;
}
