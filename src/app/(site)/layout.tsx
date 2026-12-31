import { Logo } from "@/components/Logo";
import { SiteFooter } from "@/components/landing/SiteFooter";
import { getServerLang } from "@/lib/server/lang";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const lang = await getServerLang();
  return (
    <div className="min-h-dvh bg-forest-950 text-ivory">
      <header className="mx-auto flex max-w-4xl items-center justify-between px-6 py-6">
        <Logo light />
      </header>
      <main id="main" className="mx-auto max-w-3xl px-6 pb-24 pt-10 [&_a]:text-gold [&_a]:underline [&_h2]:mt-12 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:text-ivory [&_li]:mt-2 [&_p]:mt-4 [&_p]:leading-relaxed [&_p]:text-ivory/75 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:ps-5 [&_ul]:text-ivory/75">
        {children}
      </main>
      <SiteFooter lang={lang} />
    </div>
  );
}
