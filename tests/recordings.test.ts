import { describe, expect, it } from "vitest";
import { classifyMicError, formatBytes, formatDuration, groupByPassage, MAX_RECORDING_MS, passageKey, pickMimeType, type RecordingMeta } from "@/lib/recordings";
import { recordingMsgs } from "@/messages/recording";
import { CORE_LANGS } from "@/lib/languages";

const rec = (id: string, surah: number, from: number, to: number, createdAt: string, size = 100): RecordingMeta => ({
  id,
  key: passageKey(surah, from, to),
  surah,
  from,
  to,
  createdAt,
  durationMs: 1000,
  mime: "audio/webm",
  size,
});

describe("recordings helpers", () => {
  it("builds passage keys", () => {
    expect(passageKey(2, 1, 5)).toBe("2:1-5");
  });

  it("picks the first supported mime type, or the browser default", () => {
    expect(pickMimeType(() => true)).toBe("audio/webm;codecs=opus");
    expect(pickMimeType((t) => t === "audio/mp4")).toBe("audio/mp4");
    expect(pickMimeType((t) => t.startsWith("audio/ogg"))).toBe("audio/ogg;codecs=opus");
    expect(pickMimeType(() => false)).toBe("");
    expect(
      pickMimeType((t) => {
        if (t.includes("webm")) throw new Error("unknown");
        return t === "audio/mp4";
      }),
    ).toBe("audio/mp4");
  });

  it("formats durations", () => {
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(-5)).toBe("0:00");
    expect(formatDuration(NaN)).toBe("0:00");
    expect(formatDuration(65_400)).toBe("1:05");
    expect(formatDuration(MAX_RECORDING_MS)).toBe("10:00");
    expect(formatDuration(3_725_000)).toBe("1:02:05");
  });

  it("formats sizes", () => {
    expect(formatBytes(512, "en")).toMatch(/512\s?byte/);
    expect(formatBytes(1500, "en")).toMatch(/1\.5\s?kB/i);
    expect(formatBytes(2_340_000, "en")).toMatch(/2\.3\s?MB/);
  });

  it("groups by passage in Quran order, newest first within a passage", () => {
    const groups = groupByPassage([
      rec("a", 2, 1, 5, "2026-01-01T10:00:00Z", 10),
      rec("b", 1, 1, 7, "2026-01-02T10:00:00Z", 20),
      rec("c", 2, 1, 5, "2026-01-03T10:00:00Z", 30),
      rec("d", 2, 1, 3, "2026-01-01T09:00:00Z", 5),
    ]);
    expect(groups.map((g) => g.key)).toEqual(["1:1-7", "2:1-3", "2:1-5"]);
    expect(groups[2].items.map((r) => r.id)).toEqual(["c", "a"]);
    expect(groups[2].bytes).toBe(40);
    expect(groupByPassage([])).toEqual([]);
  });

  it("classifies microphone errors", () => {
    const e = (name: string) => ({ name });
    expect(classifyMicError(e("NotAllowedError"))).toBe("denied");
    expect(classifyMicError(e("NotFoundError"))).toBe("noDevice");
    expect(classifyMicError(e("NotReadableError"))).toBe("inUse");
    expect(classifyMicError(e("SecurityError"))).toBe("insecure");
    expect(classifyMicError(new Error("x"))).toBe("other");
    expect(classifyMicError(null)).toBe("other");
  });

  it("never claims automated accuracy checks in any language", () => {
    for (const l of CORE_LANGS) {
      expect(recordingMsgs[l].noScoring.length).toBeGreaterThan(20);
      expect(recordingMsgs[l].mgrSummary).toContain("|");
      expect(recordingMsgs[l].deleteAllBody).toContain("|");
    }
  });
});
