import Link from "next/link";
import type { Metadata } from "next";
import { readSurah } from "@/lib/server/quranData";
import { normalizeArabic } from "@/lib/quran/search";
import { TEXT_SOURCE, translationInfo } from "@/lib/quran/sources";
import { LANGUAGES } from "@/lib/languages";
import { Logo, LogoMark } from "@/components/Logo";
import { GeometricStar } from "@/components/landing/GeometricStar";
import { PointerDepth, ScrollScene } from "@/components/landing/ScrollScene";
import { Reveal } from "@/components/Reveal";
import { HeroVisual } from "@/components/three/HeroVisual";
import { LandingAuthCta } from "@/components/landing/LandingAuthCta";
import { SurahRing } from "@/components/landing/SurahRing";
import { ScrollProgress } from "@/components/landing/ScrollProgress";
import { SiteFooter } from "@/components/landing/SiteFooter";
import { getServerLang } from "@/lib/server/lang";
import { msg, type Vars } from "@/lib/messages";
import { landingMessages } from "@/messages/landing";

type LKey = keyof (typeof landingMessages)["en"];

export async function generateMetadata(): Promise<Metadata> {
  return { title: msg(landingMessages, await getServerLang(), "metaTitle") };
}

const FEATURES: { n: string; title: LKey; body: LKey; href: string }[] = [
  { n: "I", title: "f1Title", body: "f1Body", href: "/memorize" },
  { n: "II", title: "f2Title", body: "f2Body", href: "/understand" },
  { n: "III", title: "f3Title", body: "f3Body", href: "/dashboard" },
  { n: "IV", title: "f4Title", body: "f4Body", href: "/revision" },
];

const STEPS: { t: LKey; d: LKey }[] = [
  { t: "st1t", d: "st1d" },
  { t: "st2t", d: "st2d" },
  { t: "st3t", d: "st3d" },
  { t: "st4t", d: "st4d" },
  { t: "st5t", d: "st5d" },
];

const FAQ: { q: LKey; a: LKey }[] = [
  { q: "q1", a: "a1" },
  { q: "q2", a: "a2" },
  { q: "q3", a: "a3" },
  { q: "q4", a: "a4" },
  { q: "q5", a: "a5" },
  { q: "q6", a: "a6" },
];

const APPROACH: [LKey, LKey][] = [
  ["ap1t", "ap1d"],
  ["ap2t", "ap2d"],
  ["ap3t", "ap3d"],
];

const PREVIEW_NAV: LKey[] = ["mToday", "mQuran", "mMemorise", "mRevision", "mUnderstand", "mTutor", "mVocab", "mJournal"];
const PREVIEW_TASKS: [LKey, number][] = [
  ["mTask1", 4],
  ["mTask2", 6],
  ["mTask3", 5],
];
const PREVIEW_RATINGS: LKey[] = ["mDifficult", "mChallenging", "mGood", "mEasy"];

export default async function Landing() {
  const lang = await getServerLang();
  const t = (k: LKey, vars?: Vars) => msg(landingMessages, lang, k, vars);
  // Show the verified translation in the visitor's language when the snapshot has one.
  const trInfo = translationInfo(LANGUAGES[lang].translation);
  const [nameBefore, nameAfter] = t("nameTitle").split("{word}");
  const nahl = await readSurah(16, trInfo.id);
  const verse = nahl.ayahs[88];
  const ikhlas = await readSurah(112, trInfo.id);
  const tokens = verse.ar.split(" ");
  // Surahs whose first ayah lies in the 30th juz, derived from the verified snapshot.
  const juzAmma = [];
  for (let n = 78; n <= 114; n++) {
    const s = await readSurah(n, trInfo.id);
    if (s.ayahs[0].juz === 30) juzAmma.push({ number: s.number, nameArabic: s.nameArabic, transliteration: s.transliteration, translation: s.translation, ayahCount: s.ayahCount });
  }

  return (
    <div className="bg-forest-950 text-ivory">
      <ScrollProgress />
      {/* ─── Scene 1: Hero ─────────────────────────────────────────── */}
      <PointerDepth className="grain grain-live relative flex min-h-[100svh] flex-col overflow-hidden">
        {/* Letterbox bars open like a film */}
        <div className="letterbox-top pointer-events-none absolute inset-x-0 top-0 z-30 h-1/2 bg-black" aria-hidden />
        <div className="letterbox-bottom pointer-events-none absolute inset-x-0 bottom-0 z-30 h-1/2 bg-black" aria-hidden />

        {/* Light & geometry layers */}
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          <div className="animate-drift absolute left-1/2 top-[38%] h-[70vmax] w-[70vmax] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgb(var(--glow-rgb)/0.22)_0%,rgb(var(--glow-rgb)/0.06)_35%,transparent_65%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_120%,rgba(28,85,65,0.55),transparent_60%)]" />
          <HeroVisual />
          <div className="absolute inset-0 bg-forest-950/45 sm:bg-transparent" />
          <p
            className="arabic absolute left-1/2 top-1/2 select-none whitespace-nowrap text-[34vmin] leading-none text-gold/[0.07] transition-transform duration-500 ease-out"
            style={{ transform: "translate(calc(-50% + var(--mx) * 40px), calc(-55% + var(--my) * 30px))" }}
          >
            تبيان
          </p>
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_45%_at_center,rgba(5,15,11,0.7)_0%,rgba(5,15,11,0.25)_60%,transparent_100%),radial-gradient(ellipse_at_center,transparent_45%,rgba(0,0,0,0.8)_100%)]" />
        </div>

        <header className="relative z-20 mx-auto flex w-full max-w-7xl items-center justify-between px-6 py-6 md:px-10">
          <Logo light />
          <nav aria-label={t("navAria")} className="hidden items-center gap-8 text-[13px] font-medium text-ivory/70 md:flex">
            <a href="#features" className="transition hover:text-gold">{t("navFeatures")}</a>
            <a href="#how" className="transition hover:text-gold">{t("navHow")}</a>
            <a href="#approach" className="transition hover:text-gold">{t("navApproach")}</a>
            <a href="#faq" className="transition hover:text-gold">{t("navFaq")}</a>
          </nav>
          <LandingAuthCta />
        </header>

        <div className="relative z-20 mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-6 pb-24 text-center">
          <p className="animate-rise mb-6 text-[11px] font-bold uppercase tracking-[0.42em] text-gold [animation-delay:1.4s]">{t("heroEyebrow")}</p>
          <h1 className="font-display text-[clamp(2.1rem,10.5vw,7.2rem)] font-light leading-[0.98] tracking-[-0.02em] [text-shadow:0_4px_40px_rgba(0,0,0,0.85)]">
            <span className="animate-rise inline-block [animation-delay:1.6s]">{t("heroTitle1")}</span>{" "}
            <span className="animate-rise gold-sheen inline-block italic [animation-delay:1.85s] [filter:drop-shadow(0_4px_24px_rgba(0,0,0,0.9))]">{t("heroTitle2")}</span>
          </h1>
          <p className="animate-rise mx-auto mt-8 max-w-2xl text-[17px] leading-relaxed text-ivory/80 [text-shadow:0_2px_18px_rgba(0,0,0,0.9)] [animation-delay:2.15s] md:text-lg">
            {t("heroBody")}
          </p>
          <div className="animate-rise mt-10 flex flex-col items-center gap-3 [animation-delay:2.4s] sm:flex-row">
            <Link href="/signup" className="group inline-flex h-12 items-center gap-2.5 rounded-full bg-gold px-7 text-[15px] font-semibold text-forest-950 shadow-[0_10px_40px_-10px_rgb(var(--glow-rgb)/0.8)] transition hover:bg-[var(--glow-hover)]">
              {t("ctaStart")}
              <span className="transition-transform group-hover:translate-x-1 rtl:-scale-x-100" aria-hidden>→</span>
            </Link>
            <Link href="/quran" className="inline-flex h-12 items-center rounded-full border border-ivory/25 px-7 text-[15px] font-semibold text-ivory transition hover:border-gold hover:text-gold">
              {t("ctaExplore")}
            </Link>
          </div>
        </div>

        <div className="animate-fade absolute inset-x-0 bottom-8 z-20 flex flex-col items-center gap-2 text-[10px] uppercase tracking-[0.3em] text-ivory/40 [animation-delay:3s]" aria-hidden>
          {t("scroll")}
          <span className="h-10 w-px bg-gradient-to-b from-gold/70 to-transparent" />
        </div>
      </PointerDepth>

      {/* ─── Scene 2: The name ─────────────────────────────────────── */}
      <section className="relative overflow-hidden border-t border-gold/10 bg-forest-900 py-28 md:py-40" aria-labelledby="name-title">
        <div className="pattern-girih pointer-events-none absolute inset-0 opacity-[0.06]" aria-hidden />
        <div className="relative mx-auto max-w-5xl px-6 text-center">
          <Reveal>
            <p className="text-[11px] font-bold uppercase tracking-[0.4em] text-gold/80">{t("nameEyebrow")}</p>
            <h2 id="name-title" className="mt-5 font-display text-4xl font-light md:text-6xl">
              {nameBefore}
              <span className="italic text-gold">Tibyān</span>
              {nameAfter}
            </h2>
          </Reveal>
          <Reveal delay={150}>
            <figure className="mx-auto mt-14 max-w-4xl">
              <blockquote>
                <p className="quran text-[clamp(1.6rem,3.6vw,2.6rem)] leading-[2.3] text-ivory/90" lang="ar">
                  {tokens.map((w, i) =>
                    normalizeArabic(w).startsWith("تبين") ? (
                      <span key={i} className="text-gold [text-shadow:0_0_30px_rgb(var(--glow-rgb)/0.55)]">
                        {w}{" "}
                      </span>
                    ) : (
                      <span key={i}>{w} </span>
                    ),
                  )}
                </p>
                <p className="mx-auto mt-8 max-w-3xl font-display text-lg font-light italic leading-relaxed text-ivory/75 md:text-xl"><span lang={trInfo.language}>“{verse.tr[trInfo.id]}”</span></p>
              </blockquote>
              <figcaption className="mt-6 text-xs text-ivory/50">
                {t("nameCaption", { surah: nahl.transliteration, ref: `${nahl.number}:${verse.n}`, source: TEXT_SOURCE.name, translation: trInfo.name })}
              </figcaption>
            </figure>
          </Reveal>
        </div>
      </section>

      {/* ─── Scene 3: Product preview ──────────────────────────────── */}
      <section className="relative overflow-hidden bg-forest-950 py-24 md:py-32" aria-labelledby="preview-title">
        <div className="pointer-events-none absolute left-1/2 top-0 h-[600px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(28,85,65,0.5),transparent_70%)]" aria-hidden />
        <div className="relative mx-auto max-w-6xl px-6">
          <Reveal className="mx-auto max-w-2xl text-center">
            <p className="text-[11px] font-bold uppercase tracking-[0.4em] text-gold/80">{t("previewEyebrow")}</p>
            <h2 id="preview-title" className="mt-4 font-display text-4xl font-light md:text-5xl">
              {t("previewTitle")}
            </h2>
          </Reveal>
          <ScrollScene className="mt-16 [perspective:1600px]">
            <div
              className="mx-auto max-w-5xl overflow-hidden rounded-2xl border border-gold/20 bg-[#0d1c17] shadow-[0_60px_120px_-40px_rgba(0,0,0,0.9),0_0_0_1px_rgb(var(--glow-rgb)/0.08)] transition-transform duration-100 will-change-transform"
              style={{ transform: "rotateX(calc((1 - var(--p)) * 22deg)) scale(calc(0.9 + var(--p) * 0.1)) translateY(calc((1 - var(--p)) * 40px))", transformOrigin: "center top" }}
              role="img"
              aria-label={t("previewAria")}
            >
              <div className="flex items-center gap-2 border-b border-white/5 px-4 py-3" aria-hidden>
                <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                <span className="ms-3 text-[11px] text-white/30">{t("previewBar")}</span>
              </div>
              <div className="grid gap-4 p-5 md:grid-cols-[200px_1fr_1fr] md:p-6" aria-hidden>
                <div className="hidden flex-col gap-1.5 md:flex">
                  <div className="mb-3 flex items-center gap-2 text-gold"><LogoMark className="h-5 w-5" /><span className="font-display text-sm tracking-[0.2em] text-ivory">TIBYAN</span></div>
                  {PREVIEW_NAV.map((x, i) => (
                    <div key={x} className={`rounded-md px-3 py-1.5 text-[12px] ${i === 0 ? "bg-white/[0.06] text-ivory" : "text-white/40"}`}>{t(x)}</div>
                  ))}
                </div>
                <div className="rounded-xl border border-white/5 bg-white/[0.02] p-5">
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gold/80">{t("mPlan")}</p>
                  {PREVIEW_TASKS.map(([a, b], i) => (
                    <div key={a} className="mt-3 flex items-center justify-between rounded-lg border border-white/5 px-3 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <span className={`h-4 w-4 rounded-full border ${i === 0 ? "border-gold bg-gold/80" : "border-white/25"}`} />
                        <span className="text-[13px] text-ivory/85">{t(a)}</span>
                      </div>
                      <span className="text-[11px] text-white/40">{t("mMin", { n: b })}</span>
                    </div>
                  ))}
                  <p className="mt-4 text-[11px] leading-relaxed text-white/35">{t("mWhy")}</p>
                </div>
                <div className="rounded-xl border border-white/5 bg-white/[0.02] p-5">
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gold/80">{t("mHideRecall")}</p>
                  <p className="quran mt-4 text-right text-[26px] text-ivory/90" lang="ar">{ikhlas.ayahs[0].ar}</p>
                  <p className="quran mt-2 text-right text-[26px] text-ivory/90 blur-[7px]" lang="ar">{ikhlas.ayahs[1].ar}</p>
                  <div className="mt-5 grid grid-cols-4 gap-1.5 text-center text-[10.5px]">
                    {PREVIEW_RATINGS.map((r, i) => (
                      <span key={r} className={`rounded-md border px-1 py-1.5 ${i === 2 ? "border-gold/60 text-gold" : "border-white/10 text-white/45"}`}>{t(r)}</span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </ScrollScene>
        </div>
      </section>

      {/* ─── Scene 3b: Surah ring ──────────────────────────────────── */}
      <section className="relative overflow-hidden border-t border-gold/10 bg-forest-950 py-24 md:py-32" aria-labelledby="ring-title">
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-[500px] w-[1100px] -translate-x-1/2 -translate-y-1/2 rounded-[100%] bg-[radial-gradient(ellipse,rgb(var(--glow-rgb)/0.12),transparent_70%)]" aria-hidden />
        <Reveal className="relative mx-auto max-w-2xl px-6 text-center">
          <p className="text-[11px] font-bold uppercase tracking-[0.4em] text-gold/80">{t("ringEyebrow", { n: juzAmma.length })}</p>
          <h2 id="ring-title" className="mt-4 font-display text-4xl font-light md:text-5xl">
            {t("ringTitle1")} <span className="italic text-gold">{t("ringTitle2")}</span>
          </h2>
          <p className="mx-auto mt-4 max-w-lg text-ivory/60">{t("ringBody")}</p>
        </Reveal>
        <div className="relative mt-14">
          <SurahRing items={juzAmma} />
        </div>
      </section>

      {/* ─── Scene 4: Features (light) ─────────────────────────────── */}
      <section id="features" className="relative bg-ivory py-28 text-forest-900 md:py-36" aria-labelledby="features-title">
        <div className="mx-auto max-w-6xl px-6">
          <Reveal className="max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.4em] text-gold-deep">{t("featEyebrow")}</p>
            <h2 id="features-title" className="mt-4 font-display text-4xl font-light leading-tight md:text-6xl">
              {t("featT1")} <em className="text-gold-deep">{t("featT2")}</em> {t("featT3")}
            </h2>
          </Reveal>
          <ol className="mt-20 grid gap-px overflow-hidden rounded-3xl border border-[#e2d8c4] bg-[#e2d8c4] md:grid-cols-2">
            {FEATURES.map((f, i) => (
              <Reveal as="li" key={f.n} delay={i * 120} className="group relative bg-ivory p-8 transition-colors duration-500 hover:bg-[#fffcf5] md:p-12">
                <span className="font-display text-6xl font-light italic text-gold/60 transition-colors duration-500 group-hover:text-gold-deep" aria-hidden>{f.n}</span>
                <h3 className="mt-6 font-display text-2xl font-normal md:text-[28px]">{t(f.title)}</h3>
                <p className="mt-4 max-w-md leading-relaxed text-forest-700/80">{t(f.body)}</p>
                <Link href={f.href} className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-gold-deep hover:underline">
                  {t("open")} <span className="rtl:-scale-x-100" aria-hidden>→</span>
                </Link>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* ─── Scene 5: How it works ─────────────────────────────────── */}
      <section id="how" className="relative overflow-hidden bg-[#efe8d9] py-28 text-forest-900 md:py-36" aria-labelledby="how-title">
        <div className="mx-auto grid max-w-6xl gap-16 px-6 md:grid-cols-[1fr_1.3fr]">
          <Reveal className="md:sticky md:top-24 md:self-start">
            <p className="text-[11px] font-bold uppercase tracking-[0.4em] text-gold-deep">{t("howEyebrow")}</p>
            <h2 id="how-title" className="mt-4 font-display text-4xl font-light leading-tight md:text-5xl">{t("howTitle")}</h2>
            <p className="mt-6 max-w-sm leading-relaxed text-forest-700/80">
              {t("howBody")}
            </p>
          </Reveal>
          <ol className="relative space-y-4 border-s border-gold/40 ps-8">
            {STEPS.map((s, i) => (
              <Reveal as="li" key={s.t} delay={i * 90} className="relative rounded-2xl border border-[#e2d8c4] bg-ivory p-6">
                <span className="absolute -start-[45px] top-6 flex h-7 w-7 items-center justify-center rounded-full border border-gold bg-[#efe8d9] font-display text-sm italic text-gold-deep" aria-hidden>
                  {i + 1}
                </span>
                <h3 className="font-display text-xl">{t(s.t)}</h3>
                <p className="mt-2 leading-relaxed text-forest-700/80">{t(s.d)}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* ─── Scene 6: Approach to knowledge ────────────────────────── */}
      <section id="approach" className="grain relative overflow-hidden bg-forest-900 py-28 md:py-36" aria-labelledby="approach-title">
        <div className="pointer-events-none absolute -right-40 top-1/2 h-[700px] w-[700px] -translate-y-1/2 text-gold opacity-[0.12]" aria-hidden>
          <GeometricStar className="h-full w-full" />
        </div>
        <div className="relative mx-auto max-w-6xl px-6">
          <Reveal className="max-w-3xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.4em] text-gold/80">{t("apEyebrow")}</p>
            <h2 id="approach-title" className="mt-4 font-display text-4xl font-light leading-tight md:text-5xl">
              {t("apTitle1")} <span className="italic text-gold">{t("apTitle2")}</span>
            </h2>
          </Reveal>
          <div className="mt-16 grid gap-6 md:grid-cols-3">
            {APPROACH.map(([h, d], i) => (
              <Reveal key={h} delay={i * 120} className="rounded-2xl border border-gold/15 bg-white/[0.02] p-7 backdrop-blur">
                <h3 className="font-display text-xl text-ivory">{t(h)}</h3>
                <p className="mt-3 leading-relaxed text-ivory/65">{t(d)}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Scene 7: FAQ ──────────────────────────────────────────── */}
      <section id="faq" className="bg-ivory py-28 text-forest-900 md:py-32" aria-labelledby="faq-title">
        <div className="mx-auto max-w-3xl px-6">
          <Reveal>
            <p className="text-[11px] font-bold uppercase tracking-[0.4em] text-gold-deep">{t("faqEyebrow")}</p>
            <h2 id="faq-title" className="mt-4 font-display text-4xl font-light">{t("faqTitle")}</h2>
          </Reveal>
          <div className="mt-12 divide-y divide-[#e2d8c4] border-y border-[#e2d8c4]">
            {FAQ.map((f) => (
              <details key={f.q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 font-display text-lg marker:hidden">
                  {t(f.q)}
                  <span className="text-2xl font-light text-gold-deep transition-transform duration-300 group-open:rotate-45" aria-hidden>+</span>
                </summary>
                <p className="mt-3 leading-relaxed text-forest-700/80">{t(f.a)}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Finale ────────────────────────────────────────────────── */}
      <section className="grain relative overflow-hidden bg-forest-950 py-32 text-center" aria-labelledby="cta-title">
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 text-gold opacity-25" aria-hidden>
          <GeometricStar className="animate-slow-spin h-full w-full" />
        </div>
        <Reveal className="relative mx-auto max-w-2xl px-6">
          <h2 id="cta-title" className="font-display text-4xl font-light md:text-6xl">{t("finTitle")}</h2>
          <p className="mx-auto mt-5 max-w-lg text-ivory/65">{t("finBody")}</p>
          <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="/signup" className="inline-flex h-12 items-center rounded-full bg-gold px-8 font-semibold text-forest-950 transition hover:bg-[var(--glow-hover)]">{t("ctaStart")}</Link>
            <Link href="/login?guest=1" className="inline-flex h-12 items-center rounded-full border border-ivory/25 px-8 font-semibold text-ivory transition hover:border-gold hover:text-gold">{t("finGuest")}</Link>
          </div>
        </Reveal>
      </section>

      <SiteFooter lang={lang} />
    </div>
  );
}
