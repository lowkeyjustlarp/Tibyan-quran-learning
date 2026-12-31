import { describe, expect, it } from "vitest";
import { buildSystemInstruction, toneInstruction } from "@/lib/tutor/prompt";
import { tutorRequestSchema } from "@/lib/tutor/schema";
import { TEXT_TONES } from "@/lib/data/types";

import { translate, TONE_LABELS } from "@/lib/i18n";

describe("text styles", () => {
  it("every style has labels in both languages and a sample line", () => {
    for (const tone of TEXT_TONES) {
      expect(TONE_LABELS.en[tone]).toBeTruthy();
      expect(TONE_LABELS.id[tone]).toBeTruthy();
      expect(translate("en", "tone.sample", tone)).not.toBe("tone.sample");
      expect(translate("id", "tone.sample", tone)).not.toBe("tone.sample");
    }
  });

  it("interpolates values and falls back to the friendly base", () => {
    expect(translate("en", "dash.planSummary", "formal", { n: 12 })).toContain("12");
    expect(translate("en", "nav.quran", "pirate")).toBe("Quran");
  });

  it("the tutor keeps the respect rule whatever the style", () => {
    for (const tone of TEXT_TONES) {
      const s = buildSystemInstruction("en", tone);
      expect(s).toContain(toneInstruction("en", tone));
      expect(s).toMatch(/full respect/);
      expect(s).toMatch(/never restyle quoted scripture/);
    }
  });

  it("schema accepts known styles, defaults to friendly, rejects unknown", () => {
    const base = { messages: [{ role: "user", text: "hi" }], task: "free", translation: "en.sahih", language: "en" };
    expect(tutorRequestSchema.parse(base).tone).toBe("friendly");
    expect(tutorRequestSchema.safeParse({ ...base, tone: "zen" }).success).toBe(true);
    expect(tutorRequestSchema.safeParse({ ...base, tone: "rude" }).success).toBe(false);
  });
});
