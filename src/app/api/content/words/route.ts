import { WORD_LANGS } from "@/lib/languages";
import { getWords, parseKey } from "@/lib/server/content";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const key = url.searchParams.get("key");
  const requested = url.searchParams.get("lang");
  const lang = WORD_LANGS.find((l) => l === requested) ?? "en";
  if (!parseKey(key)) return Response.json({ error: "Invalid ayah key. Use the form surah:ayah, e.g. 2:255." }, { status: 400 });
  try {
    return Response.json(await getWords(key!, lang), { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } });
  } catch (e) {
    console.error(`[content] ${req.url} failed:`, e instanceof Error ? (e.cause ?? e.message) : e);
    return Response.json({ error: `Word-by-word data is unavailable right now (${e instanceof Error ? e.message : "network error"}).` }, { status: 502 });
  }
}
