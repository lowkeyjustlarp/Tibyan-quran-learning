"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cx } from "@/components/ui";
import { useDownloads } from "@/lib/offline/downloads";
import { useHasSyncedStore, usePendingWrites, waitForSync } from "@/lib/offline/syncState";
import { useOnline } from "@/lib/offline/useOnline";
import { useMessages } from "@/lib/useMessages";
import { offlineMsgs } from "@/messages/offline";

/**
 * Compact connectivity pill for the app shell (header or sidebar).
 *  - online, nothing pending: a subtle "Available offline: N surahs" link (or nothing)
 *  - offline: progress is saved on this device (accounts: and will sync)
 *  - back online with queued account writes: "Syncing…" until the server confirms
 */
export function OfflineStatus({ className, showAvailable = true }: { className?: string; showAvailable?: boolean }) {
  const m = useMessages(offlineMsgs);
  const online = useOnline();
  const pending = usePendingWrites();
  const synced = useHasSyncedStore();
  const count = Object.keys(useDownloads()).length;
  const [reconnecting, setReconnecting] = useState(false);
  const wasOnline = useRef(online);

  // After reconnecting, wait for every queued account write (also ones persisted from an earlier offline session).
  useEffect(() => {
    const was = wasOnline.current;
    wasOnline.current = online;
    if (!online || was || !synced) return;
    let alive = true;
    // Shows "Syncing…" while Firestore flushes its queue after reconnection.
    setReconnecting(true);
    waitForSync()
      .catch(() => {})
      .finally(() => alive && setReconnecting(false));
    return () => {
      alive = false;
    };
  }, [online, synced]);

  let content: ReactNode = null;
  let tone: "offline" | "sync" | "quiet" = "quiet";
  if (!online) {
    tone = "offline";
    content = synced ? m("statusOfflineSync") : m("statusOffline");
  } else if (synced && (pending > 0 || reconnecting)) {
    tone = "sync";
    content = m("statusSyncing");
  } else if (showAvailable && count > 0) {
    content = (
      <Link href="/offline" className="underline-offset-2 hover:text-accent hover:underline">
        {m.tn("statusAvailable", count)}
      </Link>
    );
  }

  return (
    <div role="status" aria-live="polite" className={cx(!content && "sr-only", className)}>
      {content && (
        <span
          className={cx(
            "inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold leading-tight",
            tone === "offline" && "border-accent/50 bg-accent-soft text-ink",
            tone === "sync" && "border-line-strong bg-surface-2 text-ink-soft",
            tone === "quiet" && "border-transparent text-ink-soft",
          )}
        >
          <span
            className={cx("h-1.5 w-1.5 shrink-0 rounded-full", tone === "offline" ? "bg-gold" : tone === "sync" ? "bg-accent motion-safe:animate-pulse" : "bg-emerald-500/70")}
            aria-hidden
          />
          <span className="min-w-0">{content}</span>
        </span>
      )}
    </div>
  );
}
