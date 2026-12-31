import { describe, expect, it } from "vitest";
import { tutorRequestSchema } from "@/lib/tutor/schema";
import { TRANSLATIONS } from "@/lib/quran/sources";
import { attemptTimeout, TUTOR_BUDGET_MS } from "@/lib/tutor/budget";
import { SlidingWindowLimiter } from "@/lib/tutor/rateLimit";
import { buildGroundingBlock, buildSystemInstruction, TAFSIR_CHAR_LIMIT } from "@/lib/tutor/prompt";

const valid = { messages: [{ role: "user", text: "What does this word mean?" }], task: "explain", translation: "en.sahih", language: "en" };

describe("tutor request schema", () => {
  it("accepts every translation a learner can choose", () => {
    for (const { id } of TRANSLATIONS) expect(tutorRequestSchema.safeParse({ ...valid, translation: id }).success, id).toBe(true);
    expect(tutorRequestSchema.safeParse({ ...valid, translation: "xx.unknown" }).success).toBe(false);
  });
  it("accepts a valid request", () => {
    expect(tutorRequestSchema.safeParse({ ...valid, ayahKey: "2:255" }).success).toBe(true);
  });
  it("rejects over-long messages, bad keys and model-last history", () => {
    expect(tutorRequestSchema.safeParse({ ...valid, messages: [{ role: "user", text: "x".repeat(2001) }] }).success).toBe(false);
    expect(tutorRequestSchema.safeParse({ ...valid, ayahKey: "2-255" }).success).toBe(false);
    expect(tutorRequestSchema.safeParse({ ...valid, messages: [{ role: "model", text: "hi" }] }).success).toBe(false);
    expect(tutorRequestSchema.safeParse({ ...valid, messages: Array(13).fill({ role: "user", text: "a" }) }).success).toBe(false);
  });
});

describe("rate limiter", () => {
  it("blocks after the limit and frees up after the window", () => {
    const l = new SlidingWindowLimiter(2, 1000);
    expect(l.check("ip", 0).allowed).toBe(true);
    expect(l.check("ip", 100).allowed).toBe(true);
    const blocked = l.check("ip", 200);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfter).toBe(1);
    expect(l.check("other", 200).allowed).toBe(true);
    expect(l.check("ip", 1001).allowed).toBe(true);
  });
});

describe("model time budget", () => {
  it("leaves time for every fallback even when each model times out", () => {
    let left = TUTOR_BUDGET_MS;
    for (let n = 3; n > 0; n--) {
      const t = attemptTimeout(left, n);
      expect(t).toBeGreaterThanOrEqual(17_000);
      left -= t;
    }
    expect(left).toBeGreaterThanOrEqual(0);
  });
  it("never goes negative", () => expect(attemptTimeout(-5, 2)).toBe(0));
});

describe("prompts", () => {
  it("system instruction carries the accuracy rules and language", () => {
    const s = buildSystemInstruction("id");
    expect(s).toMatch(/Bahasa Indonesia/);
    expect(s).toMatch(/Never invent Quranic verses, hadith/);
    expect(s).toMatch(/fatwa/);
  });
  it("grounding block labels each source and truncates long tafsir", () => {
    const g = buildGroundingBlock({
      surah: { number: 1, transliteration: "Al-Faatiha", nameArabic: "الفاتحة", translation: "The Opening" },
      ayah: { n: 2, ar: "ARABIC" },
      translation: { text: "TRANSLATION", name: "Saheeh International", translator: "Saheeh International" },
      tafsir: { name: "Tafsir X", author: "Author", paragraphs: ["a".repeat(TAFSIR_CHAR_LIMIT + 500)], covers: ["1:2"] },
      words: [{ arabic: "W", transliteration: "w", meaning: "m" }],
    });
    expect(g).toContain("VERIFIED SOURCE MATERIAL");
    expect(g).toContain("Quran 1:2");
    expect(g).toContain("[Translation — Saheeh International");
    expect(g).toContain("commentary truncated");
  });
});
