import "server-only";
import { cookies } from "next/headers";
import { loadLocale } from "@/lib/locales";
import { isUiLang, type UiLang } from "@/lib/languages";

export const LANG_COOKIE = "tibyan.lang";

/** Interface language for server-rendered public pages (set by the client in a cookie). */
export async function getServerLang(): Promise<UiLang> {
  const v = (await cookies()).get(LANG_COOKIE)?.value;
  const lang = isUiLang(v) ? v : "en";
  await loadLocale(lang);
  return lang;
}
