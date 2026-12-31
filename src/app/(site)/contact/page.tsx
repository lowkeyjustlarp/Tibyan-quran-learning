import type { Metadata } from "next";
import { getServerLang } from "@/lib/server/lang";
import { msg } from "@/lib/messages";
import { siteMessages } from "@/messages/site";

export async function generateMetadata(): Promise<Metadata> {
  return { title: msg(siteMessages, await getServerLang(), "contactMeta") };
}

export default async function Contact() {
  const lang = await getServerLang();
  const t = (k: keyof (typeof siteMessages)["en"]) => msg(siteMessages, lang, k);
  const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL;
  const [noneBefore, noneAfter] = t("contactNone").split("{env}");
  return (
    <>
      <p className="text-[11px] font-bold uppercase tracking-[0.4em] text-gold">{t("contactEyebrow")}</p>
      <h1 className="mt-4 font-display text-5xl font-light">{t("contactTitle")}</h1>
      <p>{t("contactIntro")}</p>
      {email ? (
        <p>
          {t("contactEmail")} <a href={`mailto:${email}`}>{email}</a>
        </p>
      ) : (
        <p>
          {noneBefore}
          <code>NEXT_PUBLIC_CONTACT_EMAIL</code>
          {noneAfter}
        </p>
      )}
      <p>{t("contactAyah")}</p>
    </>
  );
}
