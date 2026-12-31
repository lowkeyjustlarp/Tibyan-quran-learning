"use client";
import type { Ayah, TranslationId } from "@/lib/quran/types";
import { translationInfo } from "@/lib/quran/sources";
import { useMessages } from "@/lib/useMessages";
import { quranMsgs } from "@/messages/quran";

/** The translator's footnotes, or a note when the chosen translation could not be loaded. */
export function TranslationNotes({ ayah, translation }: { ayah: Ayah; translation: TranslationId }) {
  const m = useMessages(quranMsgs);
  if (ayah.tr[translation] === "") return <p className="mt-2 text-sm text-ink-soft">{m("translationMissing")}</p>;
  if (!ayah.notes) return null;
  return (
    <details className="mt-2 max-w-3xl text-[13px] leading-relaxed text-ink-soft">
      <summary className="cursor-pointer font-semibold hover:text-ink">{m("footnotes")}</summary>
      <p className="mt-1.5" lang={translationInfo(translation).language}>
        {ayah.notes}
      </p>
    </details>
  );
}
