"use client";
import { useEffect, useRef } from "react";
import { useUserData } from "@/lib/data/UserDataProvider";
import { firstAyahOfPage, lastAyahOfPage, surahOfPage } from "@/lib/quran/mushaf";

/** A page counts towards a reading session after it has been open this long. */
const SEEN_MS = 10_000;

/** Saves reading time as a study session, from pages that were really open, for real statistics. */
export function useReadingLog(visible: readonly number[]) {
  const { logSession } = useUserData();
  const log = useRef(logSession);
  const seen = useRef(new Set<number>());
  useEffect(() => {
    log.current = logSession;
  }, [logSession]);
  useEffect(() => {
    const id = setTimeout(() => visible.forEach((p) => seen.current.add(p)), SEEN_MS);
    return () => clearTimeout(id);
  }, [visible]);
  useEffect(() => {
    let since = Date.now();
    let spent = 0;
    const pages = seen.current;
    const flush = () => {
      if (spent < 30_000 || !pages.size) return;
      const list = [...pages];
      const ayahs = list.reduce((a, p) => a + lastAyahOfPage(p) - firstAyahOfPage(p) + 1, 0);
      log.current({ type: "read", surah: surahOfPage(list[list.length - 1]), from: null, to: null, ayahs, minutes: Math.max(1, Math.round(spent / 60_000)), mode: null }).catch(() => {});
      spent = 0;
      pages.clear();
    };
    const pause = () => {
      if (document.visibilityState === "visible") since = Date.now();
      else {
        spent += Date.now() - since;
        flush();
      }
    };
    document.addEventListener("visibilitychange", pause);
    return () => {
      document.removeEventListener("visibilitychange", pause);
      if (document.visibilityState === "visible") spent += Date.now() - since;
      flush();
    };
  }, []);
}
