import { cx } from "@/lib/cx";
import { CORE_LANGS, LAZY_LANGS, type UiLang } from "@/lib/languages";
import { BOOT_TEXT } from "@/messages/boot";
import { systemMessages } from "@/messages/system";

/** Shows one span per interface language, picked by CSS from the inherited <html lang> (no JS needed). */
const SHOW_FOR: Record<UiLang, string> = {
  en: "[&:lang(en)]:inline",
  id: "[&:lang(id)]:inline",
  ar: "[&:lang(ar)]:inline",
  ur: "[&:lang(ur)]:inline",
  tr: "[&:lang(tr)]:inline",
  ms: "[&:lang(ms)]:inline",
  fr: "[&:lang(fr)]:inline",
  es: "[&:lang(es)]:inline",
  ru: "[&:lang(ru)]:inline",
  de: "[&:lang(de)]:inline",
  nl: "[&:lang(nl)]:inline",
  pt: "[&:lang(pt)]:inline",
  bs: "[&:lang(bs)]:inline",
  sw: "[&:lang(sw)]:inline",
  fa: "[&:lang(fa)]:inline",
  hi: "[&:lang(hi)]:inline",
  bn: "[&:lang(bn)]:inline",
  zh: "[&:lang(zh)]:inline",
  ja: "[&:lang(ja)]:inline",
  ko: "[&:lang(ko)]:inline",
};

/**
 * TIBYAN's loading animation: an eight-point star that traces itself in gold
 * while an inner star turns, with the name breathing beneath. Server-safe (no JS).
 *
 * Pass `label` for a specific (already translated) text, or `labelKey` to show the
 * built-in label in the visitor's interface language without needing it on the server.
 */
export function BrandLoader({
  label,
  labelKey = "loadLoading",
  full = true,
  className,
}: {
  label?: string;
  labelKey?: "loadLoading" | "loadOpening";
  full?: boolean;
  className?: string;
}) {
  const texts: [UiLang, string][] = [...CORE_LANGS.map((l): [UiLang, string] => [l, systemMessages[l][labelKey]]), ...LAZY_LANGS.map((l): [UiLang, string] => [l, BOOT_TEXT[l][labelKey]])];
  const star = (r: number, inner: number) => {
    const pts: string[] = [];
    for (let i = 0; i < 16; i++) {
      const a = (Math.PI / 8) * i - Math.PI / 2;
      const rr = i % 2 === 0 ? r : inner;
      pts.push(`${(50 + rr * Math.cos(a)).toFixed(2)},${(50 + rr * Math.sin(a)).toFixed(2)}`);
    }
    return pts.join(" ");
  };
  return (
    <div role="status" aria-live="polite" className={cx("flex flex-col items-center justify-center gap-6 text-accent", full && "min-h-dvh", className)}>
      <div className="relative h-24 w-24">
        <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle,rgb(var(--glow-rgb)/0.35),transparent_65%)] [animation:loader-pulse_2.4s_ease-in-out_infinite]" aria-hidden />
        <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" fill="none" aria-hidden>
          <circle cx="50" cy="50" r="46" stroke="currentColor" strokeOpacity="0.15" strokeWidth="1" />
          <polygon points={star(44, 30)} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" pathLength={1} strokeDasharray="1" className="[animation:loader-draw_2.8s_ease-in-out_infinite]" />
          <g className="origin-center [animation:loader-spin_6s_linear_infinite] [transform-box:fill-box]">
            <polygon points={star(24, 16)} fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeWidth="1.2" />
          </g>
          <circle cx="50" cy="50" r="4" fill="currentColor" className="origin-center [animation:loader-pulse_1.4s_ease-in-out_infinite] [transform-box:fill-box]" />
        </svg>
      </div>
      <p data-brand className="font-display text-sm tracking-[0.5em] text-ink" aria-hidden>
        {"TIBYAN".split("").map((ch, i) => (
          <span key={i} className="inline-block [animation:loader-letter_1.8s_ease-in-out_infinite]" style={{ animationDelay: `${i * 0.12}s` }}>
            {ch}
          </span>
        ))}
      </p>
      <p className="text-xs text-ink-soft">
        {label ??
          texts.map(([l, text]) => (
            <span key={l} className={cx("hidden", SHOW_FOR[l])}>
              {text}
            </span>
          ))}
      </p>
    </div>
  );
}
