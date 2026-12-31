import { brandIcon } from "@/lib/server/brandIcon";

/** /pwa-icon?size=192|512&maskable=1 — PNG icons for the web app manifest. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const size = url.searchParams.get("size") === "512" ? 512 : 192;
  const res = brandIcon(size, url.searchParams.get("maskable") === "1");
  res.headers.set("Cache-Control", "public, max-age=604800, immutable");
  return res;
}
