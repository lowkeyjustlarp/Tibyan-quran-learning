import Link from "next/link";
import { GeometricStar } from "@/components/landing/GeometricStar";
import { getServerLang } from "@/lib/server/lang";
import { msg } from "@/lib/messages";
import { systemMessages } from "@/messages/system";

export default async function AppNotFound() {
  const lang = await getServerLang();
  const t = (k: keyof (typeof systemMessages)["en"]) => msg(systemMessages, lang, k);
  return (
    <div className="grain relative flex min-h-[70vh] flex-col items-center justify-center overflow-hidden rounded-3xl bg-forest-950 px-6 py-16 text-center text-ivory">
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[90vmin] w-[90vmin] -translate-x-1/2 -translate-y-1/2 text-gold opacity-20" aria-hidden>
        <GeometricStar className="animate-slow-spin h-full w-full" />
      </div>
      <p className="relative font-display text-[clamp(5rem,18vw,10rem)] font-light leading-none">
        <span className="gold-sheen">4</span>
        <span className="text-ivory/90">0</span>
        <span className="gold-sheen">4</span>
      </p>
      <h1 className="relative mt-4 font-display text-2xl font-light md:text-3xl">{t("nfTitle")}</h1>
      <p className="relative mx-auto mt-3 max-w-md text-ivory/65">{t("nfBodyApp")}</p>
      <div className="relative mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/dashboard" className="inline-flex h-11 items-center rounded-full bg-gold px-6 font-semibold text-forest-950 transition hover:bg-[var(--glow-hover)]">
          {t("nfBack")}
        </Link>
        <Link href="/quran" className="inline-flex h-11 items-center rounded-full border border-ivory/25 px-6 font-semibold text-ivory transition hover:border-gold hover:text-gold">
          {t("nfBrowse")}
        </Link>
      </div>
    </div>
  );
}
