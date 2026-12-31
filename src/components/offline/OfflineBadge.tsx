"use client";
import { cx } from "@/components/ui";
import { useDownloads } from "@/lib/offline/downloads";
import { useMessages } from "@/lib/useMessages";
import { offlineMsgs } from "@/messages/offline";

/** Small "Offline" chip shown when a surah has been downloaded to this device. */
export function OfflineBadge({ surah, className }: { surah: number; className?: string }) {
  const m = useMessages(offlineMsgs);
  const entry = useDownloads()[String(surah)];
  if (!entry) return null;
  return (
    <span className={cx("inline-flex items-center gap-1 rounded-full border border-accent/40 bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent", className)} title={m("availableOffline")}>
      <svg viewBox="0 0 16 16" className="h-2.5 w-2.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M8 2.5v7M5 7l3 3 3-3M3 13.5h10" />
      </svg>
      <span className="sr-only">{m("availableOffline")}</span>
      <span aria-hidden>{m("badge")}</span>
    </span>
  );
}
