"use client";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui";
import { downloadMushaf, isMushafDownloaded, offlineSupported } from "@/lib/offline/downloads";
import { useMessages } from "@/lib/useMessages";
import { mushafMsgs } from "@/messages/mushaf";

/** Saves all 604 pages on this device. */
export function MushafOffline() {
  const m = useMessages(mushafMsgs);
  const toast = useToast();
  const [state, setState] = useState<"unknown" | "none" | "saved" | { done: number; total: number }>("unknown");
  const abort = useRef<AbortController | null>(null);
  useEffect(() => {
    let alive = true;
    if (offlineSupported())
      isMushafDownloaded()
        .then((ok) => alive && setState(ok ? "saved" : "none"))
        .catch(() => {});
    return () => {
      alive = false;
      abort.current?.abort();
    };
  }, []);

  if (state === "unknown") return null;
  if (state === "saved")
    return (
      <span className="inline-flex items-center gap-1.5 px-2 text-xs font-semibold text-ink-soft">
        <Icon.Check className="h-3.5 w-3.5 text-accent" /> {m("saved")}
      </span>
    );
  const busy = typeof state === "object";
  const start = async () => {
    abort.current = new AbortController();
    setState({ done: 0, total: 32 });
    try {
      await downloadMushaf((done, total) => setState({ done, total }), abort.current.signal);
      setState("saved");
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      setState("none");
      toast(m("saveFailed", { reason: e instanceof Error ? e.message : String(e) }), "error");
    }
  };
  return (
    <Button size="sm" variant="secondary" onClick={start} disabled={busy}>
      <Icon.Download className="h-3.5 w-3.5" /> <span aria-live="polite">{busy ? m("saving", state) : m("save")}</span>
    </Button>
  );
}
