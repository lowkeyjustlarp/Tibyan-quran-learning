"use client";
import { prefersReducedMotion } from "@/lib/motion";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Button, Dialog, Notice, cx } from "@/components/ui";
import { Icon } from "@/components/icons";
import { useUserData } from "@/lib/data/UserDataProvider";
import { formatDate } from "@/lib/dates";
import { useAyahAudio } from "@/lib/quran/useAyahAudio";
import { useMessages } from "@/lib/useMessages";
import {
  MAX_RECORDING_MS,
  addRecording,
  classifyMicError,
  deleteRecording,
  formatDuration,
  isRecordingSupported,
  listRecordings,
  onRecordingsChange,
  passageKey,
  pickMimeType,
  type MicErrorKind,
  type Recording,
} from "@/lib/recordings";
import { recordingMsgs } from "@/messages/recording";
import { useRecordingPlayer } from "./useRecordingPlayer";

type Status = "idle" | "requesting" | "recording" | "saving";
type ErrorKind = MicErrorKind | "save" | "load";

const noopSubscribe = () => () => {};
const errorKey = { denied: "errDenied", noDevice: "errNoDevice", inUse: "errInUse", insecure: "errInsecure", other: "errOther", save: "errSave", load: "errLoad" } as const;
const DATE_OPTS: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" };

export function MicIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11a6.5 6.5 0 0013 0M12 17.5V21M8.5 21h7" />
    </svg>
  );
}

/**
 * Lets a learner record their own recitation of a passage, keep it privately on
 * this device, and listen back next to the reference reciter. Nothing is
 * uploaded and nothing is scored.
 */
export function RecitationRecorder({ surah, from, to, ayahs, className }: { surah: number; from: number; to: number; ayahs: { g: number; n: number }[]; className?: string }) {
  const t = useMessages(recordingMsgs);
  const { prefs } = useUserData();
  const supported = useSyncExternalStore(noopSubscribe, isRecordingSupported, () => null);
  const key = passageKey(surah, from, to);

  const [status, setStatus] = useState<Status>("idle");
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<ErrorKind | null>(null);
  const [notice, setNotice] = useState<"saved" | "autoStopped" | "deleted" | null>(null);
  const [recs, setRecs] = useState<Recording[] | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Recording | null>(null);
  /** Recording being compared: the reference plays first, then this recording. */
  const [compareState, setCompare] = useState<string | null>(null);

  const player = useRecordingPlayer();
  const audioOpts = useMemo(() => ({ reciter: prefs.reciter, repeat: 1, autoAdvance: true }), [prefs.reciter]);
  const ref = useAyahAudio(ayahs, audioOpts);
  const refStarted = useRef(false);
  const playMine = player.play;
  // A reference failure ends the comparison.
  const compare = compareState && !ref.error ? { id: compareState } : null;

  // Capture resources — all released by releaseCapture().
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const meterRef = useRef<HTMLSpanElement | null>(null);
  const autoStopped = useRef(false);
  const mounted = useRef(true);

  /* ─── Saved recordings for this passage ─── */
  useEffect(() => {
    if (!supported) return;
    let alive = true;
    const load = () =>
      listRecordings(key)
        .then((r) => alive && setRecs(r))
        .catch(() => {
          if (!alive) return;
          setRecs([]);
          setError("load");
        });
    load();
    const off = onRecordingsChange(load);
    return () => {
      alive = false;
      off();
    };
  }, [key, supported]);

  /* ─── Capture ─── */
  const releaseCapture = useCallback(() => {
    if (timerRef.current != null) window.clearInterval(timerRef.current);
    timerRef.current = null;
    if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    ctxRef.current?.close().catch(() => {});
    ctxRef.current = null;
    if (meterRef.current) meterRef.current.style.transform = "scaleX(0)";
  }, []);

  const stopRecording = useCallback(() => {
    const r = recorderRef.current;
    if (r && r.state !== "inactive") {
      try {
        r.stop();
      } catch {
        /* already stopped */
      }
    }
    // Stop the microphone immediately; the recorder still flushes its last chunk.
    releaseCapture();
  }, [releaseCapture]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      // Leaving mid-recording keeps what was captured (onstop still saves it).
      stopRecording();
    };
  }, [stopRecording]);

  const startMeter = (stream: MediaStream) => {
    if (prefersReducedMotion()) return;
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    try {
      const ctx = new Ctx();
      ctxRef.current = ctx;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const data = new Uint8Array(analyser.fftSize);
      let last = 0;
      const tick = (now: number) => {
        rafRef.current = requestAnimationFrame(tick);
        if (now - last < 50) return; // ~20 fps is plenty for a level bar
        last = now;
        analyser.getByteTimeDomainData(data);
        let peak = 0;
        for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i] - 128));
        const level = Math.min(1, (peak / 128) * 1.6);
        if (meterRef.current) meterRef.current.style.transform = `scaleX(${level.toFixed(3)})`;
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      /* meter is optional */
    }
  };

  const start = async () => {
    if (status !== "idle") return;
    setError(null);
    setNotice(null);
    player.stop();
    ref.stop();
    setCompare(null);
    autoStopped.current = false;
    setStatus("requesting");

    let stream: MediaStream;
    try {
      // The permission prompt appears here, only after the learner pressed Record.
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (e) {
      if (mounted.current) {
        setStatus("idle");
        setError(classifyMicError(e));
      }
      return;
    }
    if (!mounted.current) {
      stream.getTracks().forEach((tr) => tr.stop());
      return;
    }
    streamRef.current = stream;

    const mime = pickMimeType((type) => MediaRecorder.isTypeSupported(type));
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    } catch {
      releaseCapture();
      setStatus("idle");
      setError("other");
      return;
    }
    recorderRef.current = recorder;
    const chunks: Blob[] = [];
    const startedAt = performance.now();
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };
    recorder.onstop = async () => {
      recorderRef.current = null;
      releaseCapture();
      const durationMs = Math.min(MAX_RECORDING_MS, performance.now() - startedAt);
      const type = recorder.mimeType || mime || chunks[0]?.type || "audio/webm";
      const blob = new Blob(chunks, { type });
      if (blob.size === 0) {
        setStatus("idle");
        setError("other");
        return;
      }
      setStatus("saving");
      try {
        await addRecording({ surah, from, to, durationMs, mime: type, blob });
        setNotice(autoStopped.current ? "autoStopped" : "saved");
      } catch {
        setError("save");
      }
      setStatus("idle");
    };
    recorder.onerror = () => {
      setError("other");
      stopRecording();
    };

    try {
      recorder.start(1000);
    } catch (e) {
      recorderRef.current = null;
      releaseCapture();
      setStatus("idle");
      setError(classifyMicError(e));
      return;
    }
    setElapsed(0);
    setStatus("recording");
    timerRef.current = window.setInterval(() => {
      const ms = performance.now() - startedAt;
      setElapsed(ms);
      if (ms >= MAX_RECORDING_MS) {
        autoStopped.current = true;
        stopRecording();
      }
    }, 250);
    startMeter(stream);
  };

  /* ─── Playback ─── */
  const stopAllPlayback = () => {
    player.stop();
    ref.stop();
    setCompare(null);
  };

  const toggleMine = (rec: Recording) => {
    if (compare) {
      ref.stop();
      setCompare(null);
    } else ref.stop();
    player.toggle(rec);
  };

  const toggleReference = () => {
    if (compare) stopAllPlayback();
    else if (ref.index != null) ref.stop();
    else {
      player.stop();
      ref.play(0);
    }
  };

  const startCompare = (rec: Recording) => {
    player.stop();
    refStarted.current = false;
    setCompare(rec.id);
    ref.play(0);
  };

  // Compare: when the reference sequence finishes, play the learner's recording.
  useEffect(() => {
    if (!compareState || ref.error) return;
    if (ref.index != null) {
      refStarted.current = true;
      return;
    }
    if (refStarted.current && !ref.playing) {
      refStarted.current = false;
      const rec = recs?.find((r) => r.id === compareState);
      if (rec) playMine(rec, () => setCompare(null));
    }
  }, [compareState, ref.index, ref.playing, ref.error, recs, playMine]);

  const confirmDelete = async () => {
    const rec = pendingDelete;
    setPendingDelete(null);
    if (!rec) return;
    if (player.currentId === rec.id || compare?.id === rec.id) stopAllPlayback();
    try {
      await deleteRecording(rec.id);
      setNotice("deleted");
    } catch {
      setError("save");
    }
  };

  /* ─── Render ─── */
  const date = (iso: string) => formatDate(iso, t.lang, DATE_OPTS);
  const recording = status === "recording";
  const busy = status === "requesting" || status === "saving";
  const refActive = ref.index != null || ref.loading;
  const liveText =
    status === "requesting" ? t("requesting") : recording ? t("recordingNow") : status === "saving" ? t("saving") : compare ? t("comparing") : refActive ? t("playingReference") : player.playing ? t("playingYours") : notice ? t(notice) : "";

  return (
    <section aria-labelledby={`rec-${key}`} className={cx("rounded-2xl border border-line bg-surface p-4 md:p-5", className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id={`rec-${key}`} className="flex items-center gap-2 font-display text-lg text-ink">
            <MicIcon className="h-5 w-5 text-accent" />
            {t("title")}
          </h3>
          <p className="mt-0.5 text-[13px] text-ink-soft">{t("privacy")}</p>
        </div>
      </div>

      {supported === false ? (
        <div className="mt-4">
          <Notice tone="warn">{t("unsupported")}</Notice>
        </div>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {recording ? (
              <Button variant="danger" onClick={stopRecording} aria-describedby={`rec-time-${key}`}>
                <span className="h-3 w-3 rounded-[3px] bg-current" aria-hidden />
                {t("stop")}
              </Button>
            ) : (
              <Button onClick={start} disabled={busy || supported !== true}>
                <span className="h-3 w-3 rounded-full bg-danger ring-2 ring-white/70" aria-hidden />
                {t("record")}
              </Button>
            )}

            {(recording || status === "requesting") && (
              <div className="flex min-w-[9rem] flex-1 items-center gap-3">
                <span className="relative inline-flex h-2.5 w-2.5 shrink-0" aria-hidden>
                  <span className="absolute inset-0 rounded-full bg-danger motion-safe:animate-ping motion-safe:opacity-60" />
                  <span className="relative h-2.5 w-2.5 rounded-full bg-danger" />
                </span>
                <time id={`rec-time-${key}`} className="font-mono text-sm tabular-nums text-ink" aria-label={`${t("elapsed")}: ${formatDuration(elapsed)}`}>
                  {formatDuration(elapsed)} / {formatDuration(MAX_RECORDING_MS)}
                </time>
                <span className="relative hidden h-1.5 max-w-40 flex-1 overflow-hidden rounded-full bg-surface-2 motion-safe:block" aria-hidden>
                  <span ref={meterRef} className="absolute inset-0 origin-[left_center] rounded-full bg-accent rtl:origin-[right_center]" style={{ transform: "scaleX(0)" }} />
                </span>
              </div>
            )}
          </div>

          <p className="mt-2 text-xs text-ink-soft">{t("maxNote", { min: MAX_RECORDING_MS / 60000 })}</p>

          <p role="status" aria-live="polite" className="sr-only">
            {liveText}
          </p>

          {error && (
            <div className="mt-3">
              <Notice tone="error">{t(errorKey[error])}</Notice>
            </div>
          )}
          {!error && notice && status === "idle" && <p className="mt-3 text-sm font-medium text-accent">{t(notice, { min: MAX_RECORDING_MS / 60000 })}</p>}

          <div className="mt-5 border-t border-line pt-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-ink">{t("yourRecordings")}</h4>
              <Button size="sm" variant="secondary" onClick={toggleReference} disabled={recording || ayahs.length === 0} aria-pressed={refActive && !compare}>
                {refActive ? <Icon.Pause className="h-4 w-4" /> : <Icon.Volume className="h-4 w-4" />}
                {refActive ? t("stopReference") : t("playReference")}
              </Button>
            </div>
            {ref.error && <p className="mb-2 text-xs font-medium text-danger">{t("errReference")}</p>}
            {player.error && <p className="mb-2 text-xs font-medium text-danger">{t("errPlay")}</p>}
            {compare && (
              <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-ink-soft">
                <span>{t("comparing")}</span>
                <Button size="sm" variant="ghost" onClick={stopAllPlayback}>
                  <Icon.X className="h-3.5 w-3.5" />
                  {t("stopCompare")}
                </Button>
              </div>
            )}

            {recs == null ? (
              <p className="text-sm text-ink-soft">{t("loading")}</p>
            ) : recs.length === 0 ? (
              <p className="text-sm text-ink-soft">{t("none")}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {recs.map((r) => {
                  const d = date(r.createdAt);
                  const isPlaying = player.currentId === r.id && player.playing;
                  const isComparing = compare?.id === r.id;
                  return (
                    <li key={r.id} className={cx("flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2", isPlaying || isComparing ? "border-accent/50 bg-accent-soft/40" : "border-line bg-surface-2/40")}>
                      <Button size="sm" variant="ghost" onClick={() => toggleMine(r)} disabled={recording} aria-label={isPlaying ? t("pauseLabel", { date: d }) : t("playLabel", { date: d })}>
                        {isPlaying ? <Icon.Pause className="h-4 w-4" /> : <Icon.Play className="h-4 w-4" />}
                      </Button>
                      <div className="min-w-0 flex-1 text-sm">
                        <p className="truncate text-ink">{d}</p>
                        <p className="font-mono text-xs tabular-nums text-ink-soft">{formatDuration(r.durationMs)}</p>
                      </div>
                      <Button size="sm" variant="secondary" onClick={() => (isComparing ? stopAllPlayback() : startCompare(r))} disabled={recording || ayahs.length === 0} aria-label={isComparing ? t("stopCompare") : t("compareLabel", { date: d })} aria-pressed={isComparing}>
                        <Icon.Repeat className="h-4 w-4" />
                        {isComparing ? t("stopCompare") : t("compare")}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setPendingDelete(r)} disabled={recording} aria-label={t("deleteLabel", { date: d })} className="text-danger hover:text-danger">
                        <Icon.X className="h-4 w-4" />
                        <span className="sr-only sm:not-sr-only">{t("delete")}</span>
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </>
      )}

      <div className="mt-4">
        <Notice>{t("noScoring")}</Notice>
      </div>

      <Dialog
        open={pendingDelete != null}
        onClose={() => setPendingDelete(null)}
        title={t("deleteTitle")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPendingDelete(null)}>
              {t("cancel")}
            </Button>
            <Button variant="danger" onClick={confirmDelete}>
              {t("delete")}
            </Button>
          </>
        }
      >
        {pendingDelete && <p className="text-sm leading-relaxed text-ink-soft">{t("deleteBody", { date: date(pendingDelete.createdAt), duration: formatDuration(pendingDelete.durationMs) })}</p>}
      </Dialog>
    </section>
  );
}

export default RecitationRecorder;
