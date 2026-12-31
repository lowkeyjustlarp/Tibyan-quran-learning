"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Checkbox } from "@/components/controls";
import { Button, Dialog, cx } from "@/components/ui";
import { Icon } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { useUserData } from "@/lib/data/UserDataProvider";
import type { TranslationId } from "@/lib/quran/types";
import { RECITERS } from "@/lib/quran/sources";
import { downloadSurah, offlineSupported, removeSurah, useDownloads, type DownloadProgress } from "@/lib/offline/downloads";
import { useOnline } from "@/lib/offline/useOnline";
import { useMessages } from "@/lib/useMessages";
import type { Vars } from "@/lib/messages";
import { offlineMsgs } from "@/messages/offline";

type OfflineKey = keyof (typeof offlineMsgs)["en"];

export function progressLabel(m: (key: OfflineKey, vars?: Vars) => string, p: DownloadProgress | null): string {
  if (!p) return m("downloading");
  if (p.phase === "text") return m("progressText");
  if (p.phase === "page") return m("progressPage");
  if (p.phase === "audio") return m("progressAudio", { done: p.done, total: p.total });
  return m("downloading");
}

/**
 * Saves one surah (text, page and optionally recitation) for offline use.
 * `tone="dark"` matches the surah page's dark header.
 */
export function DownloadSurahButton({ surah, ayahCount, translation, tone = "light", className }: { surah: number; translation?: TranslationId; ayahCount: number; tone?: "light" | "dark"; className?: string }) {
  const m = useMessages(offlineMsgs);
  const toast = useToast();
  const online = useOnline();
  const { prefs } = useUserData();
  const entry = useDownloads()[String(surah)];
  const [open, setOpen] = useState(false);
  const [withAudio, setWithAudio] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<DownloadProgress | null>(null);
  const abort = useRef<AbortController | null>(null);
  const [supported, setSupported] = useState(true);
  useEffect(() => {
    // Cache Storage is only known after mount (and is missing on insecure origins).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSupported(offlineSupported());
    return () => abort.current?.abort();
  }, []);

  const reciter = RECITERS.find((r) => r.id === prefs.reciter) ?? RECITERS[0];
  const dark = tone === "dark";
  const outline = dark ? "border-ivory/20 bg-transparent text-ivory hover:bg-white/5" : undefined;

  if (!supported) return null;

  const start = async () => {
    setOpen(false);
    setBusy(true);
    setProgress(null);
    abort.current = new AbortController();
    try {
      await downloadSurah(surah, { includeAudio: withAudio, reciter: reciter.id, translation: translation ?? prefs.translation, onProgress: setProgress, signal: abort.current.signal });
      toast(m("downloaded", { n: surah }), "success");
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast(m("failed", { reason: e instanceof Error ? e.message : String(e) }), "error");
    } finally {
      setBusy(false);
      setProgress(null);
      abort.current = null;
    }
  };

  const remove = async () => {
    try {
      await removeSurah(surah);
      toast(m("removed", { n: surah }));
    } catch (e) {
      toast(m("failed", { reason: e instanceof Error ? e.message : String(e) }), "error");
    }
  };

  if (busy) {
    const pct = progress?.phase === "audio" && progress.total ? Math.round((progress.done / progress.total) * 100) : null;
    return (
      <span className={cx("inline-flex items-center gap-2", className)}>
        <span role="status" aria-live="polite" className={cx("inline-flex h-8 items-center gap-2 rounded-lg border px-3 text-[13px] font-semibold", dark ? "border-gold/40 text-gold" : "border-line-strong text-ink")}>
          <Icon.Download className="h-3.5 w-3.5 motion-safe:animate-pulse" aria-hidden />
          {progressLabel(m, progress)}
          {pct != null && (
            <span className={cx("h-1 w-14 overflow-hidden rounded-full", dark ? "bg-white/15" : "bg-surface-2")} aria-hidden>
              <span className="block h-full bg-gold transition-[width]" style={{ width: `${pct}%` }} />
            </span>
          )}
        </span>
        <Button size="sm" variant="ghost" className={dark ? "text-ivory/70 hover:bg-white/5 hover:text-ivory" : undefined} onClick={() => abort.current?.abort()}>
          {m("cancel")}
        </Button>
      </span>
    );
  }

  if (entry) {
    return (
      <span className={cx("inline-flex items-center gap-1", className)}>
        <span className={cx("inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[13px] font-semibold", dark ? "border-gold/40 text-gold" : "border-accent/40 bg-accent-soft text-accent")}>
          <Icon.Check className="h-3.5 w-3.5" aria-hidden />
          {m("availableOffline")}
          {entry.audio && <span className="font-normal opacity-80">· {m("withAudio")}</span>}
        </span>
        <Button size="sm" variant="ghost" className={cx("w-8 px-0", dark && "text-ivory/70 hover:bg-white/5 hover:text-ivory")} onClick={remove} aria-label={m("remove")} title={m("remove")}>
          <Icon.X className="h-3.5 w-3.5" aria-hidden />
        </Button>
      </span>
    );
  }

  return (
    <>
      <Button size="sm" variant="secondary" className={cx(outline, className)} onClick={() => setOpen(true)} disabled={!online} aria-haspopup="dialog">
        <Icon.Download className="h-3.5 w-3.5" aria-hidden /> {m("download")}
      </Button>
      {open &&
        // Portal: the surah header clips overflow and may be transformed, which would trap a fixed dialog.
        createPortal(
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={m("downloadOptions")}
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {m("cancel")}
            </Button>
            <Button onClick={start}>
              <Icon.Download className="h-4 w-4" aria-hidden /> {m("download")}
            </Button>
          </>
        }
      >
        <p className="mb-4 text-sm text-ink-soft">{m.tn("ayahCount", ayahCount)}</p>
        <Checkbox checked={withAudio} onChange={setWithAudio}>
          {m("includeAudioWith", { reciter: reciter.name })}
        </Checkbox>
        {withAudio && <p className="mt-3 text-xs leading-relaxed text-ink-soft">{m("audioNote")}</p>}
      </Dialog>,
          document.body,
        )}
    </>
  );
}
