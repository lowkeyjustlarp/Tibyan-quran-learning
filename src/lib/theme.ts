export type ThemePref = "light" | "dark" | "system";
export type Palette = "emerald" | "midnight" | "desert" | "amethyst" | "ocean" | "rose" | "charcoal" | "sunrise" | "terminal" | "neon" | "paper" | "sakura" | "arctic";
export type PaletteGroup = "heritage" | "modern";
export const THEME_KEY = "tibyan.theme";
export const PALETTE_KEY = "tibyan.palette";

export const PALETTES: { id: Palette; name: string; description: string; swatch: [string, string]; group: PaletteGroup }[] = [
  { id: "emerald", name: "Emerald", description: "Forest green, ivory and gold", swatch: ["#0e2a20", "#c9a961"], group: "heritage" },
  { id: "midnight", name: "Midnight", description: "Deep indigo night with gold", swatch: ["#111938", "#d2b26c"], group: "heritage" },
  { id: "desert", name: "Desert", description: "Warm clay, sand and amber", swatch: ["#4a2414", "#e0a965"], group: "heritage" },
  { id: "amethyst", name: "Amethyst", description: "Dusky plum with gold", swatch: ["#321a42", "#d2b26c"], group: "heritage" },
  { id: "ocean", name: "Ocean", description: "Deep teal and sea-glass", swatch: ["#0d3b40", "#7fd1c7"], group: "heritage" },
  { id: "rose", name: "Rose dusk", description: "Muted rose and warm gold", swatch: ["#4a1f2c", "#e3a58f"], group: "heritage" },
  { id: "charcoal", name: "Charcoal", description: "Graphite, silver and ink", swatch: ["#26282b", "#c9ccd1"], group: "heritage" },
  { id: "sunrise", name: "Sunrise", description: "Dawn orange over deep blue", swatch: ["#1d2a4a", "#f0a35e"], group: "heritage" },
  { id: "terminal", name: "Terminal", description: "Coder green on black, monospace", swatch: ["#070c08", "#3ddc84"], group: "modern" },
  { id: "neon", name: "Neon", description: "Synthwave magenta and cyan", swatch: ["#170d33", "#ff3ea5"], group: "modern" },
  { id: "paper", name: "Paper", description: "Newsprint black, white and red", swatch: ["#1f1f1f", "#e5534b"], group: "modern" },
  { id: "sakura", name: "Sakura", description: "Soft pink and mint pastel", swatch: ["#66334c", "#f08fb0"], group: "modern" },
  { id: "arctic", name: "Arctic", description: "Cool polar blues and frost", swatch: ["#2e3744", "#88c0d0"], group: "modern" },
];

export const LANG_KEY = "tibyan.lang";
const RTL = ["ar", "ur", "fa"];

/** Sets <html lang> and text direction (right-to-left for Arabic and Urdu). */
export function applyLanguage(lang: string) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {}
  document.documentElement.lang = lang;
  document.documentElement.dir = RTL.includes(lang) ? "rtl" : "ltr";
  // Lets server-rendered public pages (landing, about…) use the same language.
  document.cookie = `${LANG_KEY}=${lang}; path=/; max-age=31536000; samesite=lax`;
}

export function applyPalette(p: Palette) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(PALETTE_KEY, p);
  } catch {}
  if (p === "emerald") document.documentElement.removeAttribute("data-palette");
  else document.documentElement.setAttribute("data-palette", p);
}

export function applyTheme(pref: ThemePref) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(THEME_KEY, pref);
  } catch {}
  const dark = pref === "dark" || (pref === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
}

/** Inline script run before paint to avoid a flash of the wrong theme. */
export const themeBootScript = `(function(){try{var p=localStorage.getItem('${THEME_KEY}')||'system';var d=p==='dark'||(p==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);if(d)document.documentElement.classList.add('dark');document.documentElement.style.colorScheme=d?'dark':'light';var q=localStorage.getItem('${PALETTE_KEY}');if(q&&q!=='emerald')document.documentElement.setAttribute('data-palette',q);var l=localStorage.getItem('${LANG_KEY}');if(l){document.documentElement.lang=l;document.documentElement.dir=(l==='ar'||l==='ur'||l==='fa')?'rtl':'ltr';if(document.cookie.indexOf('${LANG_KEY}='+l)<0)document.cookie='${LANG_KEY}='+l+'; path=/; max-age=31536000; samesite=lax';}if(localStorage.getItem('tibyan.motion')==='reduce')document.documentElement.classList.add('reduce-motion');}catch(e){}})();`;
