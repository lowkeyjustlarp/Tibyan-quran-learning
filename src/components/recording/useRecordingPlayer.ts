"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Recording } from "@/lib/recordings";

/**
 * Plays one stored recording at a time through a single <audio> element.
 * Object URLs are revoked whenever the source changes and on unmount.
 */
export function useRecordingPlayer() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);
  const endedCb = useRef<(() => void) | null>(null);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);

  const release = useCallback(() => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
  }, []);

  const stop = useCallback(() => {
    const a = audioRef.current;
    if (a) {
      a.pause();
      a.removeAttribute("src");
      a.load();
    }
    release();
    endedCb.current = null;
    setCurrentId(null);
    setPlaying(false);
  }, [release]);

  useEffect(() => {
    const a = new Audio();
    a.preload = "auto";
    audioRef.current = a;
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onEnded = () => {
      const cb = endedCb.current;
      endedCb.current = null;
      setPlaying(false);
      setCurrentId(null);
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
      cb?.();
    };
    const onError = () => {
      if (!a.getAttribute("src")) return;
      setError(true);
      setPlaying(false);
    };
    a.addEventListener("playing", onPlay);
    a.addEventListener("pause", onPause);
    a.addEventListener("ended", onEnded);
    a.addEventListener("error", onError);
    return () => {
      a.pause();
      a.removeEventListener("playing", onPlay);
      a.removeEventListener("pause", onPause);
      a.removeEventListener("ended", onEnded);
      a.removeEventListener("error", onError);
      audioRef.current = null;
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    };
  }, []);

  /** Starts (or restarts) a recording; `onEnded` runs only if it plays to the end. */
  const play = useCallback(
    (rec: Recording, onEnded?: () => void) => {
      const a = audioRef.current;
      if (!a) return;
      a.pause();
      release();
      const url = URL.createObjectURL(rec.blob);
      urlRef.current = url;
      endedCb.current = onEnded ?? null;
      setError(false);
      setCurrentId(rec.id);
      a.src = url;
      a.play().catch((e: Error) => {
        if (e.name === "AbortError") return;
        setError(true);
        setPlaying(false);
      });
    },
    [release],
  );

  /** Pause/resume the current recording, or start `rec` if it isn't the current one. */
  const toggle = useCallback(
    (rec: Recording) => {
      const a = audioRef.current;
      if (!a) return;
      if (currentId !== rec.id) return play(rec);
      if (a.paused) a.play().catch(() => setError(true));
      else a.pause();
    },
    [currentId, play],
  );

  return { currentId, playing, error, play, toggle, stop };
}
