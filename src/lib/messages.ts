import { isUiLang, type UiLang } from "@/lib/languages";

/**
 * Per-area message tables. Every language must define every key — the
 * type below makes a missing translation a compile error.
 *
 *   export const m = defineMessages({ en: { hi: "Hello {name}" }, id: { hi: "Halo {name}" }, ... });
 *   const t = useMessages(m);  t("hi", { name })            // client components
 *   msg(m, lang, "hi", { name })                              // anywhere (server, lib code)
 */
export type MessageTable<K extends string> = { [L in UiLang]: Record<K, string> };

export function defineMessages<const K extends string>(table: { en: Record<K, string> } & { [L in Exclude<UiLang, "en">]: Record<K, string> }): MessageTable<K> {
  return table;
}

export type Vars = Record<string, string | number>;

export function fmt(s: string, vars?: Vars): string {
  return vars ? s.replace(/\{(\w+)\}/g, (_: string, k: string) => (k in vars ? String(vars[k]) : `{${k}}`)) : s;
}

export function msg<K extends string>(table: MessageTable<K>, lang: string | null | undefined, key: K, vars?: Vars): string {
  const l: UiLang = isUiLang(lang) ? lang : "en";
  return fmt(table[l]?.[key] ?? table.en[key] ?? key, vars);
}

/** Picks the plural form: forms are separated by "|" as "one|other" (e.g. "{n} ayah|{n} ayahs"). */
export function plural(s: string, n: number): string {
  if (!s.includes("|")) return s;
  const [one, other] = s.split("|");
  return n === 1 ? one : other;
}
