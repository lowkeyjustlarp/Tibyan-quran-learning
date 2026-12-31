"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useUserData } from "@/lib/data/UserDataProvider";
import { useSurahList } from "@/lib/quran/hooks";
import { recentCount, weakPoints } from "@/lib/mistakes";
import { relativeDay } from "@/lib/dates";
import { useMessages } from "@/lib/useMessages";
import { mistakeMessages } from "@/messages/mistakes";
import { Card, EmptyState, SectionTitle } from "@/components/ui";
import { useToast } from "@/components/Toast";

/** Recurring forgotten words and difficult ayahs, computed from recorded mistakes. */
export function WeakPoints({ limit = 8 }: { limit?: number }) {
  const m = useMessages(mistakeMessages);
  const toast = useToast();
  const { data, clearMistake } = useUserData();
  const { data: surahs } = useSurahList();
  const [now] = useState(() => new Date());
  const list = useMemo(() => weakPoints(data.mistakes, now, limit), [data.mistakes, now, limit]);
  const name = (n: number) => surahs?.find((s) => s.number === n)?.transliteration ?? `${n}`;

  return (
    <Card aria-labelledby="weak-title">
      <SectionTitle id="weak-title" eyebrow={m("weakEyebrow")} title={m("weakTitle")} />
      <p className="-mt-2 mb-4 text-sm text-ink-soft">{m("weakDesc")}</p>
      {list.length === 0 ? (
        <EmptyState title={m("weakTitle")}>{m("weakEmpty")}</EmptyState>
      ) : (
        <ul className="divide-y divide-line">
          {list.map((w) => {
            const ref = `${name(w.surah)} ${w.surah}:${w.ayah}`;
            return (
              <li key={w.id} className="flex flex-wrap items-center gap-3 py-3">
                {w.kind === "word" && w.word && (
                  <span className="quran min-w-[3.5rem] text-center text-2xl leading-none text-danger" lang="ar">
                    {w.word}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink">{w.kind === "word" ? m("weakWord", { ref }) : m("weakAyah", { ref })}</p>
                  <p className="text-xs text-ink-soft">{m("weakCount", { n: recentCount(w, now), when: relativeDay(w.lastAt, now, m.lang) })}</p>
                </div>
                <div className="flex gap-2">
                  <Link href={`/memorize?surah=${w.surah}&from=${w.ayah}&to=${w.ayah}&mode=${w.kind === "word" ? "missing" : "ayah"}`} className="inline-flex min-h-[36px] items-center rounded-lg bg-primary px-3 text-xs font-semibold text-on-primary transition hover:bg-primary-hover">
                    {m("practise")}
                  </Link>
                  <button
                    type="button"
                    onClick={() => clearMistake(w.id).then(() => toast(m("resolved"), "success")).catch(() => {})}
                    className="inline-flex min-h-[36px] items-center rounded-lg border border-line-strong px-3 text-xs font-semibold text-ink-soft transition hover:border-accent hover:text-ink"
                  >
                    {m("resolve")}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
