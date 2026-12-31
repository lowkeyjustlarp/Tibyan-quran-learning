import { UI_LANGS, type UiLang } from "@/lib/languages";

const LABEL: Record<UiLang, string> = {
  en: "Skip to content",
  id: "Langsung ke konten",
  ar: "انتقل إلى المحتوى",
  ur: "مواد پر جائیں",
  tr: "İçeriğe geç",
  ms: "Langkau ke kandungan",
  fr: "Aller au contenu",
  es: "Saltar al contenido",
};

/** Keyboard skip link; CSS shows the label matching <html lang>, so it needs no JS or cookies. */
export function SkipLink() {
  return (
    <a href="#main" className="skip-link">
      {UI_LANGS.map((l) => (
        <span key={l} className={l === "en" ? "skip-en" : `skip-l skip-${l}`}>
          {LABEL[l]}
        </span>
      ))}
    </a>
  );
}
