import { describe, expect, it } from "vitest";
import {
  extractCssAssets,
  extractStaticAssets,
  formatBytes,
  globalAyahFromAudioUrl,
  globalAyahRange,
  mapLimit,
  parseIndex,
  reconcileIndex,
  surahFromDataUrl,
  surahFromPageUrl,
  type DownloadIndex,
} from "@/lib/offline/helpers";

const entry = (surah: number, audio = false) => ({ surah, ayahs: 4, audio, reciter: audio ? "ar.alafasy" : null, audioFiles: audio ? 4 : 0, bytes: 1000, at: "2026-12-01T00:00:00.000Z" });

describe("offline index", () => {
  it("parses a valid index and drops malformed entries", () => {
    const raw = JSON.stringify({ "112": entry(112, true), "999": { ...entry(1), surah: 999 }, x: "nope", "1": { surah: 1 } });
    const idx = parseIndex(raw);
    expect(Object.keys(idx)).toEqual(["112"]);
    expect(idx["112"].reciter).toBe("ar.alafasy");
  });

  it("survives garbage", () => {
    expect(parseIndex(null)).toEqual({});
    expect(parseIndex("{bad json")).toEqual({});
    expect(parseIndex("[1,2]")).toEqual({});
  });

  it("reconciles against what is really cached", () => {
    const idx: DownloadIndex = { "1": entry(1), "112": entry(112), "114": entry(114) };
    const r = reconcileIndex(idx, [1, 112, 50], [1, 114]);
    expect(Object.keys(r.index)).toEqual(["1"]);
    expect(r.changed).toBe(true);
    expect(reconcileIndex({ "1": entry(1) }, [1], [1]).changed).toBe(false);
  });
});

describe("cache URL parsing", () => {
  it("reads surah numbers from data and page URLs", () => {
    expect(surahFromDataUrl("http://localhost:3100/quran-data/surah/112.json")).toBe(112);
    expect(surahFromDataUrl("http://x/quran-data/surahs.json")).toBeNull();
    expect(surahFromDataUrl("http://x/quran-data/surah/115.json")).toBeNull();
    expect(surahFromPageUrl("http://x/quran/36")).toBe(36);
    expect(surahFromPageUrl("http://x/quran")).toBeNull();
    expect(surahFromPageUrl("http://x/quran/0")).toBeNull();
  });

  it("reads global ayah numbers from recitation URLs", () => {
    expect(globalAyahFromAudioUrl("https://cdn.islamic.network/quran/audio/128/ar.alafasy/6222.mp3")).toBe(6222);
    expect(globalAyahFromAudioUrl("https://cdn.islamic.network/quran/audio/128/ar.alafasy/")).toBeNull();
    expect(globalAyahRange([{ g: 6223 }, { g: 6222 }, { g: 6225 }])).toEqual([6222, 6225]);
    expect(globalAyahRange([])).toBeNull();
  });
});

describe("extractStaticAssets", () => {
  it("finds scripts, styles, preloads and chunk paths in the inline RSC payload", () => {
    const html = `<link rel="stylesheet" href="/_next/static/css/a1b2.css" data-precedence="next"/>
<link rel="preload" href="/_next/static/media/font-x.p.woff2" as="font"/>
<script src="/_next/static/chunks/webpack-1.js" async=""></script>
<script>self.__next_f.push([1,"2:I[123,[\\"/_next/static/chunks/app/page-9.js\\"],\\"default\\"]"])</script>
<script src="/_next/static/chunks/webpack-1.js?dpl=abc" async=""></script>
<img src="/icon.svg"/>`;
    expect(extractStaticAssets(html)).toEqual([
      "/_next/static/css/a1b2.css",
      "/_next/static/media/font-x.p.woff2",
      "/_next/static/chunks/webpack-1.js",
      "/_next/static/chunks/app/page-9.js",
    ]);
  });

  it("resolves relative url() references in Turbopack CSS", () => {
    const css = `@font-face{src:url(../media/ffc7-s.3q9.woff2) format("woff2")}@font-face{src:url("/_next/static/media/def.woff2")}.a{background:url(data:image/png;base64,AAA)}.b{background:url(https://example.com/x.png)}`;
    expect(extractCssAssets(css, "/_next/static/chunks/2mxr.css")).toEqual(["/_next/static/media/ffc7-s.3q9.woff2", "/_next/static/media/def.woff2"]);
  });

  it("finds absolute font paths in CSS", () => {
    const css = `@font-face{src:url(/_next/static/media/abc-s.p.woff2) format("woff2")}@font-face{src:url("/_next/static/media/def.woff2")}`;
    expect(extractStaticAssets(css)).toEqual(["/_next/static/media/abc-s.p.woff2", "/_next/static/media/def.woff2"]);
  });
});

describe("misc helpers", () => {
  it("formats bytes", () => {
    expect(formatBytes(512, "en")).toBe("512 B");
    expect(formatBytes(1536, "en")).toBe("1.5 KB");
    expect(formatBytes(50 * 1024 * 1024, "en")).toBe("50 MB");
  });

  it("limits concurrency and keeps order", async () => {
    let inFlight = 0;
    let max = 0;
    const out = await mapLimit([5, 1, 3, 2, 4], 2, async (x) => {
      inFlight++;
      max = Math.max(max, inFlight);
      await new Promise((r) => setTimeout(r, x));
      inFlight--;
      return x * 2;
    });
    expect(out).toEqual([10, 2, 6, 4, 8]);
    expect(max).toBe(2);
  });
});
