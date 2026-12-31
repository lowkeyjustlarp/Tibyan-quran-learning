import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { SurahData } from "@/lib/quran/types";

/** Reads a surah from the verified local snapshot (server only). */
export async function readSurah(n: number): Promise<SurahData> {
  if (!Number.isInteger(n) || n < 1 || n > 114) throw new Error("Invalid surah number");
  const raw = await readFile(path.join(process.cwd(), "public", "quran-data", "surah", `${n}.json`), "utf8");
  return JSON.parse(raw) as SurahData;
}
