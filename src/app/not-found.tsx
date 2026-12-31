import Link from "next/link";
import type { Metadata } from "next";
import { Logo } from "@/components/Logo";
import { GeometricStar } from "@/components/landing/GeometricStar";
import { getServerLang } from "@/lib/server/lang";
import { msg } from "@/lib/messages";
import { systemMessages } from "@/messages/system";

export async function generateMetadata(): Promise<Metadata> {
  return { title: msg(systemMessages, await getServerLang(), "nfMetaTitle") };
}

export default async function NotFound() {
  const lang = await getServerLang();
  const t = (k: keyof (typeof systemMessages)["en"]) => msg(systemMessages, lang, k);
  return (
    <div className="grain relative flex min-h-dvh flex-col overflow-hidden bg-forest-950 text-ivory">
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[120vmin] w-[120vmin] -translate-x-1/2 -translate-y-1/2 text-gold opacity-25" aria-hidden>
        <GeometricStar className="animate-slow-spin h-full w-full" />
      </div>
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(5,15,11,0.4),rgba(0,0,0,0.85)_80%)]" aria-hidden />
      <header className="relative z-10 px-6 py-6 md:px-10">
        <Logo light />
      </header>
      <main id="main" className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 pb-20 text-center">
        <p className="animate-rise font-display text-[clamp(6rem,24vw,14rem)] font-light leading-none tracking-tight">
          <span className="gold-sheen">4</span>
          <span className="text-ivory/90">0</span>
          <span className="gold-sheen">4</span>
        </p>
        <h1 className="animate-rise mt-4 font-display text-3xl font-light [animation-delay:0.2s] md:text-4xl">{t("nfTitle")}</h1>
        <p className="animate-rise mx-auto mt-4 max-w-md text-ivory/65 [animation-delay:0.35s]">
          {t("nfBody")}
        </p>
        <div className="animate-rise mt-10 flex flex-wrap justify-center gap-3 [animation-delay:0.5s]">
          <Link href="/dashboard" className="inline-flex h-12 items-center rounded-full bg-gold px-7 font-semibold text-forest-950 transition hover:bg-[var(--glow-hover)]">
            {t("nfBack")}
          </Link>
          <Link href="/quran" className="inline-flex h-12 items-center rounded-full border border-ivory/25 px-7 font-semibold text-ivory transition hover:border-gold hover:text-gold">
            {t("nfBrowse")}
          </Link>
          <Link href="/" className="inline-flex h-12 items-center rounded-full px-5 font-semibold text-ivory/60 transition hover:text-gold">
            {t("nfHome")}
          </Link>
        </div>
      </main>
    </div>
  );
}
