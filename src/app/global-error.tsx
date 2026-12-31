"use client";
import "./globals.css";
import { BOOT_TEXT } from "@/messages/boot";

const TEXT: Record<string, [string, string, string, string, string]> = {
  en: ["Something went wrong.", "The app hit an unexpected problem. Your saved learning data is safe.", "Try again", "Home", "TIBYAN — Something went wrong"],
  id: ["Terjadi kesalahan.", "Aplikasi mengalami masalah tak terduga. Data belajarmu yang tersimpan tetap aman.", "Coba lagi", "Beranda", "TIBYAN — Terjadi kesalahan"],
  ar: ["حدث خطأ ما.", "واجه التطبيق مشكلة غير متوقعة. بيانات تعلّمك المحفوظة آمنة.", "حاول مرة أخرى", "الرئيسية", "TIBYAN — حدث خطأ"],
  ur: ["کچھ غلط ہو گیا۔", "ایپ کو ایک غیر متوقع مسئلہ پیش آیا۔ آپ کا محفوظ تعلیمی ڈیٹا محفوظ ہے۔", "دوبارہ کوشش کریں", "ہوم", "TIBYAN — کچھ غلط ہو گیا"],
  tr: ["Bir şeyler ters gitti.", "Uygulama beklenmedik bir sorunla karşılaştı. Kayıtlı öğrenme verilerin güvende.", "Tekrar dene", "Ana sayfa", "TIBYAN — Bir şeyler ters gitti"],
  ms: ["Sesuatu tidak kena.", "Aplikasi mengalami masalah yang tidak dijangka. Data pembelajaran anda yang disimpan selamat.", "Cuba lagi", "Laman utama", "TIBYAN — Sesuatu tidak kena"],
  fr: ["Un problème est survenu.", "L'application a rencontré un problème inattendu. Vos données d'apprentissage enregistrées sont en sécurité.", "Réessayer", "Accueil", "TIBYAN — Un problème est survenu"],
  es: ["Algo salió mal.", "La aplicación tuvo un problema inesperado. Tus datos de aprendizaje guardados están a salvo.", "Reintentar", "Inicio", "TIBYAN — Algo salió mal"],
  ...Object.fromEntries(Object.entries(BOOT_TEXT).map(([l, t]) => [l, t.error])),
};

function storedLang(): string {
  try {
    return localStorage.getItem("tibyan.lang") ?? "en";
  } catch {
    return "en";
  }
}

/** Last-resort error page; replaces the root layout, so it carries its own document and styling. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  if (typeof window !== "undefined") console.error("[tibyan] fatal error", error);
  const lang = typeof window !== "undefined" ? storedLang() : "en";
  const [title, body, again, home, docTitle] = TEXT[lang] ?? TEXT.en;
  const rtl = lang === "ar" || lang === "ur" || lang === "fa";
  return (
    <html lang={lang} dir={rtl ? "rtl" : "ltr"}>
      <body style={{ margin: 0, minHeight: "100dvh", background: "#050f0b", color: "#f6f1e6", fontFamily: "Georgia, serif", display: "grid", placeItems: "center", textAlign: "center", padding: 24 }}>
        <title>{docTitle}</title>
        <main>
          <svg viewBox="0 0 40 40" width="72" height="72" fill="none" stroke="#c9a961" strokeWidth="1.3" aria-hidden>
            <path d="M20 2l5.2 12.8L38 20l-12.8 5.2L20 38l-5.2-12.8L2 20l12.8-5.2z" />
            <circle cx="20" cy="20" r="3.2" fill="#c9a961" />
          </svg>
          <p style={{ letterSpacing: "0.3em", fontSize: 11, color: "#c9a961", marginTop: 24, fontFamily: "system-ui, sans-serif" }}>TIBYAN</p>
          <h1 style={{ fontWeight: 300, fontSize: 34, margin: "12px 0" }}>{title}</h1>
          <p style={{ opacity: 0.65, maxWidth: 420, margin: "0 auto", lineHeight: 1.6, fontFamily: "system-ui, sans-serif" }}>{body}</p>
          <div style={{ marginTop: 28, display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
            <button onClick={() => retry()} style={{ height: 44, padding: "0 24px", borderRadius: 999, border: 0, background: "#c9a961", color: "#050f0b", fontWeight: 600, cursor: "pointer" }}>
              {again}
            </button>
            {/* A plain link forces a full reload of the app shell. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" style={{ height: 44, padding: "0 24px", borderRadius: 999, border: "1px solid rgba(246,241,230,0.3)", color: "#f6f1e6", display: "inline-flex", alignItems: "center", textDecoration: "none", fontFamily: "system-ui, sans-serif", fontWeight: 600 }}>
              {home}
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
