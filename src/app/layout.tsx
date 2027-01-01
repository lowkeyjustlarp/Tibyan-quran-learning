import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Amiri, Amiri_Quran, Fraunces, JetBrains_Mono, Manrope, Noto_Naskh_Arabic, Noto_Sans_Bengali, Space_Grotesk } from "next/font/google";
import "./globals.css";
import "./themes.css";
import "./controls.css";
import "./mushaf.css";
import { Providers } from "@/components/Providers";
import { SkipLink } from "@/components/SkipLink";
import { themeBootScript } from "@/lib/theme";
import { siteUrl } from "@/lib/server/siteUrl";

const ui = Manrope({ subsets: ["latin", "latin-ext", "cyrillic"], variable: "--font-ui", display: "swap" });
const serif = Fraunces({ subsets: ["latin"], variable: "--font-serif", display: "swap", axes: ["opsz", "SOFT"] });
const amiri = Amiri({ subsets: ["arabic"], weight: ["400", "700"], variable: "--font-amiri", display: "swap" });
// Used only by some themes / languages, so not preloaded on every page.
const code = JetBrains_Mono({ subsets: ["latin", "latin-ext", "cyrillic"], variable: "--font-code", display: "swap", preload: false });
const grotesk = Space_Grotesk({ subsets: ["latin", "latin-ext"], variable: "--font-grotesk", display: "swap", preload: false });
const naskh = Noto_Naskh_Arabic({ subsets: ["arabic"], variable: "--font-naskh", display: "swap", preload: false });
const bengali = Noto_Sans_Bengali({ subsets: ["bengali"], variable: "--font-bengali", display: "swap", preload: false });
const amiriQuran = Amiri_Quran({ subsets: ["arabic"], weight: "400", variable: "--font-amiri-quran", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "TIBYAN — Understand the Quran. Remember it for life.", template: "%s · TIBYAN" },
  description:
    "TIBYAN helps you read, memorise, understand, revise and reflect on the Quran with verified text, named sources and a personal learning plan.",
  applicationName: "TIBYAN",
  openGraph: { type: "website", siteName: "TIBYAN" },
  twitter: { card: "summary_large_image" },
  appleWebApp: { capable: true, title: "TIBYAN", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f1e6" },
    { media: "(prefers-color-scheme: dark)", color: "#08130f" },
  ],
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="en" suppressHydrationWarning className={`${ui.variable} ${serif.variable} ${amiri.variable} ${amiriQuran.variable} ${code.variable} ${grotesk.variable} ${naskh.variable} ${bengali.variable}`}>
      <head>
        {/* Browsers hide the nonce from the DOM, so React sees a harmless mismatch. */}
        <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body className="min-h-dvh antialiased">
        <SkipLink />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
