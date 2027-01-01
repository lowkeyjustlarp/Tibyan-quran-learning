"use client";
import { useState } from "react";
import { AyahCardDialog } from "@/components/share/AyahCardDialog";
import { ayahCitation, copyText } from "@/components/quran/copy";
import { TranslationNotes } from "@/components/quran/TranslationNotes";
import { Icon } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { Button, Dialog, LinkButton, Notice, Spinner } from "@/components/ui";
import { useUserData } from "@/lib/data/UserDataProvider";
import { useSurah } from "@/lib/quran/hooks";
import { ayahOfGlobal } from "@/lib/quran/mushaf";
import { translationInfo } from "@/lib/quran/sources";
import { useMessages } from "@/lib/useMessages";
import { mushafMsgs } from "@/messages/mushaf";
import { quranMsgs } from "@/messages/quran";
import { toolMsgs } from "@/messages/tools";

/** Translation and actions for one ayah of the mushaf. */
export function AyahSheet({ g, playing, onPlay, onClose }: { g: number; playing: boolean; onPlay: () => void; onClose: () => void }) {
  const { surah: s, ayah: n } = ayahOfGlobal(g);
  const key = `${s}:${n}`;
  const m = useMessages(mushafMsgs);
  const q = useMessages(quranMsgs);
  const tool = useMessages(toolMsgs);
  const [card, setCard] = useState(false);
  const toast = useToast();
  const { prefs, data, toggleBookmark } = useUserData();
  const { data: surah, error } = useSurah(s, prefs.translation);
  const ayah = surah?.ayahs[n - 1];
  const t = translationInfo(prefs.translation);
  const saved = data.bookmarks.some((b) => b.id === key);

  if (card && surah && ayah) return <AyahCardDialog surah={surah} ayah={ayah} translation={prefs.translation} onClose={() => setCard(false)} />;

  return (
    <Dialog open onClose={onClose} title={surah ? `${surah.transliteration} ${key}` : key}>
      <div className="max-h-[50vh] overflow-y-auto">
        {error && <Notice tone="error">{q("surahLoadError")}</Notice>}
        {!surah && !error && <Spinner label={q("loading")} />}
        {surah && ayah && (
          <>
            <p className="quran text-right text-ink" style={{ fontSize: Math.min(prefs.arabicSize, 30) }} lang="ar">
              {ayah.ar}
            </p>
            <p className="mt-4 text-[15px] leading-[1.75] text-ink" lang={t.language}>
              {ayah.tr[prefs.translation]}
            </p>
            <TranslationNotes ayah={ayah} translation={prefs.translation} />
            <p className="mt-1.5 text-[11px] text-ink-soft">{q("translationName", { name: t.name })}</p>
          </>
        )}
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button size="sm" onClick={onPlay} aria-label={playing ? q("pauseAyah", { n }) : q("playAyah", { n })}>
          {playing ? <Icon.Pause className="h-4 w-4" /> : <Icon.Play className="h-4 w-4" />}
        </Button>
        <Button size="sm" variant="secondary" aria-pressed={saved} aria-label={saved ? q("unbookmarkAyah", { n }) : q("bookmarkAyah", { n })} onClick={() => toggleBookmark(s, n).catch(() => {})}>
          {saved ? <Icon.BookmarkFill className="h-4 w-4 text-accent" /> : <Icon.Bookmark className="h-4 w-4" />}
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={!ayah}
          aria-label={q("copyAyah", { n })}
          onClick={async () => surah && ayah && toast((await copyText(ayahCitation(surah, ayah, prefs.translation, q.lang))) ? q("copied") : q("copyFailed"), "info")}
        >
          <Icon.Copy className="h-4 w-4" />
        </Button>
        <Button size="sm" variant="secondary" disabled={!ayah} aria-label={tool("cardAyah", { n })} onClick={() => setCard(true)}>
          <Icon.Share className="h-4 w-4" />
        </Button>
        <LinkButton size="sm" variant="secondary" href={`/understand?key=${key}`} aria-label={q("studyAyah", { n })}>
          <Icon.Lamp className="h-4 w-4" />
        </LinkButton>
        <LinkButton size="sm" variant="secondary" href={`/memorize?surah=${s}&from=${n}&to=${n}`} aria-label={q("memoriseAyah", { n })}>
          <Icon.Brain className="h-4 w-4" />
        </LinkButton>
        <LinkButton size="sm" variant="secondary" href={`/quran/${s}#ayah-${n}`}>
          {m("surahView")}
        </LinkButton>
      </div>
    </Dialog>
  );
}
