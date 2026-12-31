import type { Metadata } from "next";
import { TAFSIRS, TRANSLATIONS, RECITERS, TEXT_SOURCE } from "@/lib/quran/sources";
import { getServerLang } from "@/lib/server/lang";
import { msg, type Vars } from "@/lib/messages";
import { siteMessages } from "@/messages/site";

export async function generateMetadata(): Promise<Metadata> {
  return { title: msg(siteMessages, await getServerLang(), "aboutMeta") };
}

export default async function About() {
  const lang = await getServerLang();
  const t = (k: keyof (typeof siteMessages)["en"], vars?: Vars) => msg(siteMessages, lang, k, vars);
  const [snapBefore, snapAfter] = t("aboutSnapshot").split("{cmd}");
  return (
    <>
      <p className="text-[11px] font-bold uppercase tracking-[0.4em] text-gold">{t("aboutEyebrow")}</p>
      <h1 className="mt-4 font-display text-5xl font-light">{t("aboutTitle")}</h1>
      <p>{t("aboutIntro")}</p>
      <h2>{t("aboutSourcesH")}</h2>
      <ul>
        <li>
          {t("aboutArabic", { name: TEXT_SOURCE.name, provider: TEXT_SOURCE.provider })} {TEXT_SOURCE.license}
        </li>
        <li>
          {t("aboutTranslations", { list: TRANSLATIONS.map((tr) => `${tr.languageName}: ${tr.translator} [${tr.via}]`).join("; ") })} <a href="https://tanzil.net/trans/">tanzil.net/trans</a> · <a href="https://quranenc.com">QuranEnc.com</a> · <a href="https://quran.com">Quran.com</a>
        </li>
        <li>{t("aboutTafsir", { list: TAFSIRS.map((tf) => `${tf.name} — ${tf.author}`).join("; ") })}</li>
        <li>{t("aboutWbw")}</li>
        <li>{t("aboutRecitations", { list: RECITERS.map((r) => r.name).join(", ") })}</li>
      </ul>
      <p>
        {snapBefore}
        <code>npm run data:quran</code>
        {snapAfter}
      </p>
      <h2>{t("aboutWontH")}</h2>
      <ul>
        <li>{t("aboutWont1")}</li>
        <li>{t("aboutWont2")}</li>
        <li>{t("aboutWont3")}</li>
        <li>{t("aboutWont4")}</li>
      </ul>
    </>
  );
}
