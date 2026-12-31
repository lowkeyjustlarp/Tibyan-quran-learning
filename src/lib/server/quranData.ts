import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { extraTranslationPath, isExtraTranslation, withTranslation, type ExtraTranslation, type SurahData, type TranslationId } from "@/lib/quran/types";

const load = async (file: string) => JSON.parse(await readFile(path.join(process.cwd(), "public", "quran-data", file), "utf8")) as unknown;

/** Reads a surah, with the given translation, from the verified local snapshot (server only). */
export async function readSurah(n: number, translation: TranslationId): Promise<SurahData> {
  if (!Number.isInteger(n) || n < 1 || n > 114) throw new Error("Invalid surah number");
  const surah = (await load(`surah/${n}.json`)) as SurahData;
  if (!isExtraTranslation(translation)) return surah;
  return withTranslation(surah, translation, (await load(extraTranslationPath(translation, n))) as ExtraTranslation);
}
