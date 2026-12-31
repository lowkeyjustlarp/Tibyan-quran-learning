import type { LazyLang, UiLang } from "@/lib/languages";

/**
 * Interface languages stored in src/messages/locales/{lang}.json and downloaded
 * only when chosen, so other learners do not pay for them. The core languages
 * live in the message tables themselves.
 */
type Locale = Record<string, Record<string, string>>;
type Loader = () => Promise<{ default: Locale }>;

const LOADERS: Record<LazyLang, Loader> = {
  ru: () => import("@/messages/locales/ru.json"),
  ko: () => import("@/messages/locales/ko.json"),
  ja: () => import("@/messages/locales/ja.json"),
  zh: () => import("@/messages/locales/zh.json"),
  de: () => import("@/messages/locales/de.json"),
  fa: () => import("@/messages/locales/fa.json"),
  bn: () => import("@/messages/locales/bn.json"),
  hi: () => import("@/messages/locales/hi.json"),
  pt: () => import("@/messages/locales/pt.json"),
  nl: () => import("@/messages/locales/nl.json"),
  bs: () => import("@/messages/locales/bs.json"),
  sw: () => import("@/messages/locales/sw.json"),
};

const loaded = new Map<string, Locale>();
const failed = new Set<string>();
const pending = new Map<string, Promise<void>>();
const listeners = new Set<() => void>();

const loaderFor = (lang: string): Loader | undefined => (Object.hasOwn(LOADERS, lang) ? LOADERS[lang as LazyLang] : undefined);

export const localeText = (lang: string | null | undefined, table: string, key: string): string | undefined => (lang ? loaded.get(lang)?.[table]?.[key] : undefined);

/** True once text can be shown. After a failed download that means the English fallback. */
export const isLocaleReady = (lang: UiLang) => !loaderFor(lang) || loaded.has(lang) || failed.has(lang);

/** Never rejects; a failed download is tried again on the next call. */
export function loadLocale(lang: UiLang): Promise<void> {
  const loader = loaderFor(lang);
  if (!loader || loaded.has(lang)) return Promise.resolve();
  let p = pending.get(lang);
  if (!p) {
    p = loader()
      .then((m) => {
        loaded.set(lang, m.default);
        failed.delete(lang);
      })
      .catch(() => {
        failed.add(lang);
      })
      .finally(() => {
        pending.delete(lang);
        listeners.forEach((l) => l());
      });
    pending.set(lang, p);
  }
  return p;
}

export function subscribeLocales(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}
