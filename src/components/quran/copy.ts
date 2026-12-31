import { TEXT_SOURCE, translationInfo } from "@/lib/quran/sources";
import type { Ayah, SurahMeta, TranslationId } from "@/lib/quran/types";
import { msg } from "@/lib/messages";
import { quranMsgs } from "@/messages/quran";

/** Copy-ready text: labels follow the interface language; the citation data stays exact. */
export function ayahCitation(surah: SurahMeta, ayah: Ayah, translation: TranslationId, lang: string = "en") {
  const t = translationInfo(translation);
  return [
    ayah.ar,
    "",
    `"${ayah.tr[translation]}"`,
    "",
    msg(quranMsgs, lang, "citeRef", { ref: `${surah.number}:${ayah.n}`, name: surah.transliteration }),
    msg(quranMsgs, lang, "citeSources", { text: TEXT_SOURCE.name, name: t.name, translator: t.translator }),
  ].join("\n");
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
