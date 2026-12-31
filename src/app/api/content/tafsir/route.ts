import { getTafsir, parseKey } from "@/lib/server/content";
import { TAFSIRS } from "@/lib/quran/sources";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const key = url.searchParams.get("key");
  const id = url.searchParams.get("id") ?? "";
  if (!parseKey(key)) return Response.json({ error: "Invalid ayah key." }, { status: 400 });
  if (!TAFSIRS.some((t) => t.id === id)) return Response.json({ error: "Unknown tafsir source." }, { status: 400 });
  try {
    return Response.json(await getTafsir(key!, id), { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } });
  } catch (e) {
    console.error(`[content] ${req.url} failed:`, e instanceof Error ? (e.cause ?? e.message) : e);
    return Response.json({ error: `Tafsir is unavailable right now (${e instanceof Error ? e.message : "network error"}).` }, { status: 502 });
  }
}
