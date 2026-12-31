const BASE = "https://tibyan.invalid";

/**
 * Where to go after sign-in. Only paths on this site are accepted: the value comes from the
 * URL, and browsers read forms such as "/\evil.com" or "/<tab>/evil.com" as another website.
 */
export function safeNext(next: string | null | undefined, fallback = "/dashboard"): string {
  if (!next || !next.startsWith("/")) return fallback;
  try {
    const url = new URL(next, BASE);
    if (url.origin !== BASE) return fallback;
    const path = url.pathname + url.search + url.hash;
    // "/.//evil.com" normalises to a path that would be protocol-relative on its own.
    return path.startsWith("//") ? fallback : path;
  } catch {
    return fallback;
  }
}
