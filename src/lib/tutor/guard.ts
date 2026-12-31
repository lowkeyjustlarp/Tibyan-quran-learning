/** Request checks for the tutor: every accepted request spends the site's Gemini quota. */

/**
 * False when a browser reports that another website sent the request. Non-browser clients
 * can omit or fake these headers, so rate limits still apply to everyone.
 */
export function isSameSiteRequest(req: Request): boolean {
  const site = req.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === (req.headers.get("x-forwarded-host") ?? req.headers.get("host"));
  } catch {
    return false;
  }
}

/** Expands "::" so equivalent IPv6 spellings share one key. */
function ipv6Prefix(ip: string): string {
  const [head, tail] = ip.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const groups = ip.includes("::") ? [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right] : left;
  return groups.slice(0, 4).map((g) => (parseInt(g, 16) || 0).toString(16)).join(":");
}

/**
 * Rate-limit key. Headers written by the hosting platform win over X-Forwarded-For, whose
 * entries a caller may be able to supply. One IPv6 customer controls a whole /64, so it counts as one.
 */
export function clientKey(headers: Headers): string {
  const raw = headers.get("x-vercel-forwarded-for") ?? headers.get("x-real-ip") ?? headers.get("x-forwarded-for") ?? "";
  const ip = raw.split(",")[0].trim().toLowerCase().slice(0, 64);
  if (!ip) return "unknown";
  const mapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return mapped[1];
  return ip.includes(":") ? `${ipv6Prefix(ip)}::/64` : ip;
}

/** Reads the body but stops as soon as it exceeds `maxBytes`. Returns null when it is too large. */
export async function readLimited(req: Request, maxBytes: number): Promise<string | null> {
  if (Number(req.headers.get("content-length")) > maxBytes) return null;
  if (!req.body) return "";
  const reader = req.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let out = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return out + decoder.decode();
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel().catch(() => {});
      return null;
    }
    out += decoder.decode(value, { stream: true });
  }
}
