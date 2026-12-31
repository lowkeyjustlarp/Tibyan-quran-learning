import { describe, expect, it } from "vitest";
import { safeNext } from "@/lib/safeNext";
import { buildCsp } from "@/lib/server/csp";
import { clientKey, isSameSiteRequest, readLimited } from "@/lib/tutor/guard";
import { SlidingWindowLimiter } from "@/lib/tutor/rateLimit";

describe("post-login redirect", () => {
  it("keeps paths on this site", () => {
    expect(safeNext("/memorize?surah=112&from=1#x")).toBe("/memorize?surah=112&from=1#x");
  });
  it.each(["//evil.com", "/\\evil.com", "/\t/evil.com", "/\n//evil.com", "/.//evil.com", "https://evil.com", "javascript:alert(1)", "", null])("rejects %j", (n) => {
    const out = safeNext(n);
    expect(new URL(out, "https://site.test").origin).toBe("https://site.test");
    expect(out).toBe("/dashboard");
  });
});

describe("content security policy", () => {
  it("allows scripts only through the nonce", () => {
    const script = buildCsp("abc").split("; ").find((d) => d.startsWith("script-src"))!;
    expect(script).toContain("'nonce-abc'");
    expect(script).not.toMatch(/unsafe-inline|unsafe-eval|\*/);
  });
  it("frames only the configured sign-in domain and ignores malformed values", () => {
    expect(buildCsp("n", { authDomain: "x.firebaseapp.com" })).toContain("frame-src 'self' https://x.firebaseapp.com;");
    expect(buildCsp("n", { authDomain: "x.com; script-src *" })).toContain("frame-src 'self';");
  });
});

describe("tutor request guard", () => {
  const req = (headers: Record<string, string>) => new Request("https://site.test/api/tutor", { method: "POST", headers });
  it("rejects other websites", () => {
    expect(isSameSiteRequest(req({ "sec-fetch-site": "cross-site" }))).toBe(false);
    expect(isSameSiteRequest(req({ "sec-fetch-site": "same-origin" }))).toBe(true);
    expect(isSameSiteRequest(req({ origin: "https://evil.com", host: "site.test" }))).toBe(false);
    expect(isSameSiteRequest(req({ origin: "https://site.test", host: "site.test" }))).toBe(true);
    expect(isSameSiteRequest(req({ origin: "null", host: "site.test" }))).toBe(false);
  });
  it("prefers the platform's address over a caller-supplied one", () => {
    expect(clientKey(new Headers({ "x-forwarded-for": "6.6.6.6", "x-vercel-forwarded-for": "1.2.3.4" }))).toBe("1.2.3.4");
  });
  it("groups an IPv6 /64 and equivalent spellings", () => {
    const k = (ip: string) => clientKey(new Headers({ "x-real-ip": ip }));
    expect(k("2001:db8:1:2::1")).toBe(k("2001:0db8:0001:0002:ffff:1:2:3"));
    expect(k("2001:db8:1:2::1")).not.toBe(k("2001:db8:1:3::1"));
    expect(k("::ffff:1.2.3.4")).toBe("1.2.3.4");
  });
  it("stops reading oversized bodies even without a content-length", async () => {
    let pulled = 0;
    const body = new ReadableStream({ pull(c) { pulled++; c.enqueue(new Uint8Array(1000)); } });
    const r = new Request("https://site.test", { method: "POST", body, duplex: "half" } as RequestInit);
    expect(await readLimited(r, 5000)).toBeNull();
    expect(pulled).toBeLessThan(20);
    expect(await readLimited(new Request("https://site.test", { method: "POST", body: "halo ٱلْ" }), 5000)).toBe("halo ٱلْ");
  });
  it("keeps the limiter's memory bounded under many addresses", () => {
    const l = new SlidingWindowLimiter(1, 1000);
    for (let i = 0; i < 6000; i++) l.check(`ip${i}`, 1);
    expect((l as unknown as { hits: Map<string, unknown> }).hits.size).toBeLessThanOrEqual(5000);
  });
});
