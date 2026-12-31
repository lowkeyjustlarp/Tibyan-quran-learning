"use client";
import { useMessages } from "@/lib/useMessages";
import { quranMsgs } from "@/messages/quran";

export function AyahNumber({ n, className = "" }: { n: number; className?: string }) {
  const m = useMessages(quranMsgs);
  return (
    <span className={`relative inline-flex h-9 w-9 shrink-0 items-center justify-center text-[12px] font-bold text-accent ${className}`} aria-label={m("ayahRef", { ref: n })}>
      <svg viewBox="0 0 40 40" className="absolute inset-0 h-full w-full" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden>
        <path d="M20 3l4.7 4.6h6.7v6.7L36 20l-4.6 4.7v6.7h-6.7L20 36l-4.7-4.6H8.6v-6.7L4 20l4.6-4.7V8.6h6.7z" />
      </svg>
      <span className="relative tabular-nums">{n}</span>
    </span>
  );
}
