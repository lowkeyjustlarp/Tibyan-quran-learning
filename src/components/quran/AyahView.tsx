"use client";
import Link from "next/link";
import { useState } from "react";
import type { Ayah, SurahMeta, TranslationId } from "@/lib/quran/types";
import { translationInfo } from "@/lib/quran/sources";
import { Icon } from "@/components/icons";
import { cx } from "@/components/ui";
import { TranslationNotes } from "./TranslationNotes";
import { AyahNumber } from "./AyahNumber";
import { AyahCardDialog } from "@/components/share/AyahCardDialog";
import { toolMsgs } from "@/messages/tools";
import { ayahCitation, copyText } from "./copy";
import { useToast } from "@/components/Toast";
import { useMessages } from "@/lib/useMessages";
import { quranMsgs } from "@/messages/quran";

interface Props {
  surah: SurahMeta;
  ayah: Ayah;
  translation: TranslationId;
  arabicSize: number;
  showTransliteration: boolean;
  bookmarked: boolean;
  playing: boolean;
  onPlay: () => void;
  onBookmark: () => void;
  highlighted?: boolean;
}

export function AyahView({ surah, ayah, translation, arabicSize, showTransliteration, bookmarked, playing, onPlay, onBookmark, highlighted }: Props) {
  const toast = useToast();
  const m = useMessages(quranMsgs);
  const tool = useMessages(toolMsgs);
  const [card, setCard] = useState(false);
  const t = translationInfo(translation);
  const key = `${surah.number}:${ayah.n}`;
  const iconBtn = "inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-soft transition hover:bg-surface-2 hover:text-ink";
  return (
    <article
      id={`ayah-${ayah.n}`}
      aria-label={m("ayahRef", { ref: key })}
      className={cx("scroll-mt-24 border-b border-line py-7 transition-colors duration-500", (highlighted || playing) && "bg-accent-soft/25 -mx-4 px-4 md:-mx-6 md:px-6 rounded-xl")}
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AyahNumber n={ayah.n} />
          <span className="text-xs text-ink-soft tabular-nums">
            {key} · {m("juz", { n: ayah.juz })} ·{" "}
            <Link href={`/mushaf?ayah=${key}`} className="underline decoration-line-strong underline-offset-2 hover:text-ink">
              {m("page", { n: ayah.page })}
            </Link>
            {ayah.sajda && <span className="ms-1 font-semibold text-accent">· {m("sajdah")}</span>}
          </span>
        </div>
        <div className="flex items-center gap-0.5">
          <button className={cx(iconBtn, playing && "text-accent")} onClick={onPlay} aria-label={playing ? m("pauseAyah", { n: ayah.n }) : m("playAyah", { n: ayah.n })}>
            {playing ? <Icon.Pause className="h-4 w-4" /> : <Icon.Play className="h-4 w-4" />}
          </button>
          <button className={cx(iconBtn, bookmarked && "text-accent")} onClick={onBookmark} aria-pressed={bookmarked} aria-label={bookmarked ? m("unbookmarkAyah", { n: ayah.n }) : m("bookmarkAyah", { n: ayah.n })}>
            {bookmarked ? <Icon.BookmarkFill className="h-4 w-4" /> : <Icon.Bookmark className="h-4 w-4" />}
          </button>
          <button
            className={iconBtn}
            onClick={async () => toast((await copyText(ayahCitation(surah, ayah, translation, m.lang))) ? m("copied") : m("copyFailed"), "info")}
            aria-label={m("copyAyah", { n: ayah.n })}
          >
            <Icon.Copy className="h-4 w-4" />
          </button>
          <button className={iconBtn} onClick={() => setCard(true)} aria-label={tool("cardAyah", { n: ayah.n })}>
            <Icon.Share className="h-4 w-4" />
          </button>
          <Link className={iconBtn} href={`/understand?key=${key}`} aria-label={m("studyAyah", { n: ayah.n })}>
            <Icon.Lamp className="h-4 w-4" />
          </Link>
          <Link className={iconBtn} href={`/memorize?surah=${surah.number}&from=${ayah.n}&to=${ayah.n}`} aria-label={m("memoriseAyah", { n: ayah.n })}>
            <Icon.Brain className="h-4 w-4" />
          </Link>
        </div>
      </div>
      <p className="quran text-right text-ink" style={{ fontSize: arabicSize }} lang="ar">
        {ayah.ar}
      </p>
      {showTransliteration && (
        <p className="mt-3 text-sm italic leading-relaxed text-ink-soft" aria-label={m("transliteration")}>
          {ayah.translit}
        </p>
      )}
      <p className="mt-4 max-w-3xl text-[15.5px] leading-[1.75] text-ink" lang={t.language}>
        {ayah.tr[translation]}
      </p>
      <TranslationNotes ayah={ayah} translation={translation} />
      <p className="mt-1.5 text-[11px] text-ink-soft">{m("translationName", { name: t.name })}</p>
      {card && <AyahCardDialog surah={surah} ayah={ayah} translation={translation} onClose={() => setCard(false)} />}
    </article>
  );
}
