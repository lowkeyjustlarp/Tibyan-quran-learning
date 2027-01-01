/* TIBYAN service worker — offline reading and review.
 *
 * Registered only in production builds (src/components/offline/ServiceWorkerRegistrar.tsx).
 * Cache names are shared with src/lib/offline/downloads.ts; keep them in sync.
 *
 *  /_next/static/*            cache-first (immutable build assets, self-hosted fonts)
 *  /quran-data/*.json         cache-first in tibyan-quran-v1 (verified static snapshot)
 *  page navigations           network-first (short timeout) → cached page → offline page
 *  RSC fetches (RSC: 1/_rsc)  network-only; when they fail the Next router falls back
 *                             to a full navigation, which is then served from cache
 *  cdn.islamic.network audio  cache-first only for downloaded surahs, otherwise network
 *  /api/*                     never cached
 */
const VERSION = "v1";
const STATIC_CACHE = `tibyan-static-${VERSION}`;
const QURAN_CACHE = `tibyan-quran-${VERSION}`;
const PAGES_CACHE = `tibyan-pages-${VERSION}`;
const AUDIO_CACHE = `tibyan-audio-${VERSION}`;
const CURRENT = [STATIC_CACHE, QURAN_CACHE, PAGES_CACHE, AUDIO_CACHE];
const AUDIO_HOST = "cdn.islamic.network";
const NAV_TIMEOUT_MS = 3500;

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith("tibyan-") && !CURRENT.includes(k)).map((k) => caches.delete(k)));
      if (self.registration.navigationPreload) {
        try {
          await self.registration.navigationPreload.disable();
        } catch {}
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (url.origin !== self.location.origin) {
    if (url.hostname === AUDIO_HOST) event.respondWith(audio(req));
    return;
  }

  const path = url.pathname;
  if (path.startsWith("/api/") || path === "/sw.js") return;

  // React Server Component payloads (soft navigations, prefetches): network only.
  if (req.headers.get("RSC") === "1" || url.searchParams.has("_rsc")) return;

  if (req.mode === "navigate") {
    event.respondWith(navigate(event, req, url));
    return;
  }
  if (path.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(req, STATIC_CACHE));
    return;
  }
  if (path.startsWith("/quran-data/") && path.endsWith(".json")) {
    event.respondWith(cacheFirst(req, QURAN_CACHE, true));
    return;
  }
  if (path === "/manifest.webmanifest" || path === "/icon.svg" || path.startsWith("/pwa-icon") || path === "/apple-icon") {
    event.respondWith(networkFirst(req, STATIC_CACHE));
  }
});

async function cacheFirst(req, cacheName, ignoreSearch = false) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req, { ignoreSearch });
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) cache.put(req, res.clone()).catch(() => {});
  return res;
}

async function networkFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone()).catch(() => {});
    return res;
  } catch (e) {
    const hit = await cache.match(req);
    if (hit) return hit;
    throw e;
  }
}

/** Audio is only served from the cache when the learner downloaded it; streaming is never cached here. */
async function audio(req) {
  const cache = await caches.open(AUDIO_CACHE);
  const hit = await cache.match(req.url);
  return hit || fetch(req);
}

/** Pages are cached by path (query strings such as ?surah=2 share the same client-rendered page). */
const pageKey = (url) => new Request(new URL(url.pathname, url.origin).href);

async function navigate(event, req, url) {
  const cache = await caches.open(PAGES_CACHE);
  const network = fetch(req).then((res) => {
    const type = res.headers.get("content-type") || "";
    if (res.ok && res.status === 200 && type.includes("text/html") && !res.redirected) {
      event.waitUntil(cache.put(pageKey(url), res.clone()).catch(() => {}));
    }
    return res;
  });
  network.catch(() => {});
  try {
    return await withTimeout(network, NAV_TIMEOUT_MS);
  } catch {
    const hit = await cache.match(pageKey(url));
    if (hit) return hit;
    // Slow but online: keep waiting for the network rather than showing the offline page.
    try {
      return await network;
    } catch {
      return offlinePage(req, cache);
    }
  }
}

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const id = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then(
      (v) => {
        clearTimeout(id);
        resolve(v);
      },
      (e) => {
        clearTimeout(id);
        reject(e);
      },
    );
  });
}

const TEXT = {
  en: { title: "You are offline", body: "This page has not been saved for offline use yet. These pages are available on this device:", open: "Open", retry: "Try again", dashboard: "Dashboard", offline: "Offline downloads", surah: "Surah" },
  id: { title: "Kamu sedang offline", body: "Halaman ini belum disimpan untuk penggunaan offline. Halaman berikut tersedia di perangkat ini:", open: "Buka", retry: "Coba lagi", dashboard: "Dasbor", offline: "Unduhan offline", surah: "Surah" },
  ar: { title: "أنت غير متصل", body: "لم تُحفظ هذه الصفحة للاستخدام دون اتصال بعد. الصفحات المتاحة على هذا الجهاز:", open: "فتح", retry: "إعادة المحاولة", dashboard: "لوحة التحكم", offline: "التنزيلات دون اتصال", surah: "سورة" },
  ur: { title: "آپ آف لائن ہیں", body: "یہ صفحہ ابھی آف لائن استعمال کے لیے محفوظ نہیں ہوا۔ اس ڈیوائس پر یہ صفحات دستیاب ہیں:", open: "کھولیں", retry: "دوبارہ کوشش کریں", dashboard: "ڈیش بورڈ", offline: "آف لائن ڈاؤن لوڈز", surah: "سورۃ" },
  tr: { title: "Çevrimdışısınız", body: "Bu sayfa henüz çevrimdışı kullanım için kaydedilmedi. Bu cihazda şu sayfalar mevcut:", open: "Aç", retry: "Tekrar dene", dashboard: "Panel", offline: "Çevrimdışı indirmeler", surah: "Sure" },
  ms: { title: "Anda di luar talian", body: "Halaman ini belum disimpan untuk kegunaan luar talian. Halaman berikut tersedia pada peranti ini:", open: "Buka", retry: "Cuba lagi", dashboard: "Papan pemuka", offline: "Muat turun luar talian", surah: "Surah" },
  fr: { title: "Vous êtes hors ligne", body: "Cette page n’a pas encore été enregistrée pour une utilisation hors ligne. Pages disponibles sur cet appareil :", open: "Ouvrir", retry: "Réessayer", dashboard: "Tableau de bord", offline: "Téléchargements hors ligne", surah: "Sourate" },
  es: { title: "Estás sin conexión", body: "Esta página aún no se ha guardado para usarla sin conexión. Páginas disponibles en este dispositivo:", open: "Abrir", retry: "Reintentar", dashboard: "Panel", offline: "Descargas sin conexión", surah: "Sura" },
};

function pickLang(req) {
  const header = req.headers.get("accept-language") || "";
  for (const part of header.split(",")) {
    const code = part.trim().slice(0, 2).toLowerCase();
    if (TEXT[code]) return code;
  }
  return "en";
}

async function offlinePage(req, cache) {
  const lang = pickLang(req);
  const t = TEXT[lang];
  const rtl = lang === "ar" || lang === "ur";
  const keys = await cache.keys();
  const paths = keys.map((k) => new URL(k.url).pathname);
  const links = [];
  if (paths.includes("/dashboard")) links.push(["/dashboard", t.dashboard]);
  if (paths.includes("/mushaf")) links.push(["/mushaf", "Mushaf"]);
  if (paths.includes("/offline")) links.push(["/offline", t.offline]);
  paths
    .map((p) => /^\/quran\/(\d+)$/.exec(p))
    .filter(Boolean)
    .map((m) => Number(m[1]))
    .sort((a, b) => a - b)
    .forEach((n) => links.push([`/quran/${n}`, `${t.surah} ${n}`]));
  const items = links.map(([href, label]) => `<li><a href="${href}">${label}</a></li>`).join("");
  const html = `<!doctype html><html lang="${lang}" dir="${rtl ? "rtl" : "ltr"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TIBYAN · ${t.title}</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#050f0b;color:#f4efe3;font:16px/1.6 system-ui,sans-serif}main{max-width:32rem;padding:2rem}h1{color:#d8b45a;font-weight:500}a{color:#d8b45a}li{margin:.35rem 0}button{margin-top:1rem;padding:.6rem 1.2rem;border-radius:999px;border:1px solid #d8b45a;background:transparent;color:#d8b45a;font:inherit;cursor:pointer}</style></head>
<body><main><h1>${t.title}</h1><p>${t.body}</p><ul>${items}</ul><button type="button" onclick="location.reload()">${t.retry}</button></main></body></html>`;
  return new Response(html, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || "/dashboard";
  event.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const c of all) {
        if (new URL(c.url).origin === self.location.origin && "focus" in c) {
          await c.focus();
          if ("navigate" in c && new URL(c.url).pathname !== target) {
            try {
              await c.navigate(target);
            } catch {}
          }
          return;
        }
      }
      await self.clients.openWindow(target);
    })(),
  );
});
