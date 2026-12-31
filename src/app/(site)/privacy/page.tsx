import type { Metadata } from "next";
import { getServerLang } from "@/lib/server/lang";
import { msg } from "@/lib/messages";
import { siteMessages } from "@/messages/site";

export async function generateMetadata(): Promise<Metadata> {
  return { title: msg(siteMessages, await getServerLang(), "privMeta") };
}

export default async function Privacy() {
  const lang = await getServerLang();
  const t = (k: keyof (typeof siteMessages)["en"]) => msg(siteMessages, lang, k);
  return (
    <>
      <p className="text-[11px] font-bold uppercase tracking-[0.4em] text-gold">{t("privEyebrow")}</p>
      <h1 className="mt-4 font-display text-5xl font-light">{t("privTitle")}</h1>
      <p>{t("privIntro")}</p>
      <h2>{t("privGuestH")}</h2>
      <p>{t("privGuest")}</p>
      <h2>{t("privAccountsH")}</h2>
      <p>{t("privAccounts")}</p>
      <p>{t("privGoogle")}</p>
      <h2>{t("privTutorH")}</h2>
      <p>{t("privTutor")}</p>
      <p>{t("privTutorContext")}</p>
      <h2>{t("privDeviceH")}</h2>
      <p>{t("privRecordings")}</p>
      <p>{t("privDownloads")}</p>
      <h2>{t("privProvidersH")}</h2>
      <p>{t("privProviders")}</p>
      <h2>{t("privControlsH")}</h2>
      <ul>
        <li>{t("privControl1")}</li>
        <li>{t("privControl2")}</li>
      </ul>
    </>
  );
}
