"use client";
import { useSyncExternalStore } from "react";
import { isUiLang, type UiLang } from "@/lib/languages";
import { msg, plural, type MessageTable, type Vars } from "@/lib/messages";

/**
 * The active interface language. Read from <html lang>, which is kept in sync
 * with the learner's preference (and set before paint from localStorage), so it
 * also works on public pages before sign-in. Server render uses English.
 */
function subscribe(cb: () => void) {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  return () => mo.disconnect();
}
const read = (): UiLang => {
  const l = document.documentElement.lang;
  return isUiLang(l) ? l : "en";
};

export function useUiLang(): UiLang {
  return useSyncExternalStore(subscribe, read, () => "en");
}

export function useMessages<K extends string>(table: MessageTable<K>) {
  const lang = useUiLang();
  const t = (key: K, vars?: Vars) => msg(table, lang, key, vars);
  /** Same as t(), choosing "one|other" by vars.n. */
  const tn = (key: K, n: number, vars?: Vars) => plural(msg(table, lang, key, { n, ...vars }), n);
  return Object.assign(t, { lang, tn });
}
