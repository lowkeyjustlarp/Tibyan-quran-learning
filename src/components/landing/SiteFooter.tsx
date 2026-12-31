import Link from "next/link";
import { Logo } from "@/components/Logo";
import { msg } from "@/lib/messages";
import type { UiLang } from "@/lib/languages";
import { siteMessages } from "@/messages/site";

/** Site footer. Server-safe: server parents pass the interface language (from getServerLang). */
export function SiteFooter({ lang = "en" }: { lang?: UiLang }) {
  const t = (k: keyof (typeof siteMessages)["en"]) => msg(siteMessages, lang, k);
  return (
    <footer className="border-t border-gold/10 bg-forest-950 text-ivory/60">
      <div className="mx-auto grid max-w-6xl gap-10 px-6 py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo light />
          <p className="mt-4 max-w-xs text-sm leading-relaxed">{t("footTagline")}</p>
        </div>
        <nav aria-label={t("footLearn")} className="text-sm">
          <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.2em] text-gold/70">{t("footLearn")}</p>
          <ul className="space-y-2">
            <li><Link href="/quran" className="hover:text-gold">{t("footQuran")}</Link></li>
            <li><Link href="/memorize" className="hover:text-gold">{t("footMemorize")}</Link></li>
            <li><Link href="/understand" className="hover:text-gold">{t("footUnderstand")}</Link></li>
            <li><Link href="/paths" className="hover:text-gold">{t("footPaths")}</Link></li>
          </ul>
        </nav>
        <nav aria-label={t("footSiteAria")} className="text-sm">
          <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.2em] text-gold/70">TIBYAN</p>
          <ul className="space-y-2">
            <li><Link href="/about" className="hover:text-gold">{t("footAbout")}</Link></li>
            <li><Link href="/privacy" className="hover:text-gold">{t("footPrivacy")}</Link></li>
            <li><Link href="/contact" className="hover:text-gold">{t("footContact")}</Link></li>
          </ul>
        </nav>
        <nav aria-label={t("footAccount")} className="text-sm">
          <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.2em] text-gold/70">{t("footAccount")}</p>
          <ul className="space-y-2">
            <li><Link href="/login" className="hover:text-gold">{t("footSignIn")}</Link></li>
            <li><Link href="/signup" className="hover:text-gold">{t("footCreate")}</Link></li>
            <li><Link href="/login?guest=1" className="hover:text-gold">{t("footGuest")}</Link></li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-white/5 px-6 py-6 text-center text-[11px] text-ivory/40">{t("footCredits")}</div>
    </footer>
  );
}
