"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LogoMark } from "./Logo";
import { cx } from "@/lib/cx";
import { useMessages } from "@/lib/useMessages";
import { systemMessages } from "@/messages/system";

/** Shared error screen for route error boundaries. Shows details only in development. */
export function ErrorScreen({ error, retry, inShell = false }: { error: unknown; retry: () => void; inShell?: boolean }) {
  const t = useMessages(systemMessages);
  const [retrying, setRetrying] = useState(false);
  useEffect(() => {
    console.error("[tibyan] page error", error);
  }, [error]);
  const digest = error instanceof Error ? (error as Error & { digest?: string }).digest : undefined;
  const offline = typeof navigator !== "undefined" && !navigator.onLine;
  return (
    <div className={cx("relative flex flex-col items-center justify-center overflow-hidden px-6 text-center", inShell ? "min-h-[70vh]" : "min-h-dvh bg-canvas")}>
      <div className="pattern-girih pointer-events-none absolute inset-0 opacity-[0.06]" aria-hidden />
      <div className="relative">
        <div className="relative mx-auto mb-8 h-28 w-28" aria-hidden>
          <LogoMark className="h-full w-full text-accent opacity-30" />
          <svg viewBox="0 0 40 40" className="absolute inset-0 h-full w-full text-danger" fill="none" stroke="currentColor" strokeWidth="1.2">
            <path d="M10 30 L30 10" strokeDasharray="2 2" />
          </svg>
        </div>
        <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-accent">{t("errEyebrow")}</p>
        <h1 className="mt-3 font-display text-3xl text-ink md:text-4xl">{t("errTitle")}</h1>
        <p className="mx-auto mt-3 max-w-md leading-relaxed text-ink-soft">
          {offline ? t("errOffline") : t("errBody")}
        </p>
        {process.env.NODE_ENV === "development" && error instanceof Error && (
          <pre className="mx-auto mt-5 max-w-lg overflow-auto rounded-lg border border-line bg-surface-2 p-3 text-start text-xs text-ink-soft" dir="ltr">{error.message}</pre>
        )}
        {digest && <p className="mt-3 text-[11px] text-ink-soft">{t("errReference", { id: digest })}</p>}
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button
            onClick={() => {
              setRetrying(true);
              retry();
              setTimeout(() => setRetrying(false), 1500);
            }}
            className="inline-flex h-11 items-center rounded-full bg-primary px-6 text-sm font-semibold text-on-primary transition hover:bg-primary-hover"
          >
            {retrying ? t("errRetrying") : t("errRetry")}
          </button>
          <Link href="/dashboard" className="inline-flex h-11 items-center rounded-full border border-line-strong px-6 text-sm font-semibold text-ink transition hover:border-accent">
            {t("errDashboard")}
          </Link>
        </div>
      </div>
    </div>
  );
}
