import { describe, expect, it } from "vitest";
import { choicesFor, isSameWord, pickBlanks, tokenize } from "@/lib/practice";
import surah112 from "../public/quran-data/surah/112.json";
import surah2 from "../public/quran-data/surah/2.json";

describe("missing-word practice never alters scripture", () => {
  const text = surah2.ayahs[1].ar; // 2:2 contains pause marks
  const tokens = tokenize(text);

  it("tokens rejoin to exactly the original text", () => {
    expect(tokens.map((t) => t.text).join(" ")).toBe(text.split(/\s+/).join(" "));
  });

  it("never blanks pause marks and is deterministic", () => {
    const a = pickBlanks(tokens, 0.5, 42);
    expect(a).toEqual(pickBlanks(tokens, 0.5, 42));
    for (const i of a) expect(tokens[i].isWord).toBe(true);
    expect(tokens.some((t) => !t.isWord)).toBe(true);
  });

  it("choices always include the original word, without duplicates", () => {
    const pool = surah112.ayahs.flatMap((x) => tokenize(x.ar).map((t) => t.text));
    const answer = tokenize(surah112.ayahs[0].ar)[1].text;
    const c = choicesFor(answer, pool, 7);
    expect(c).toContain(answer);
    expect(new Set(c).size).toBe(c.length);
    expect(c.filter((w) => isSameWord(w, answer))).toHaveLength(1);
  });
});
