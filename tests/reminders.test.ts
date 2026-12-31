import { describe, expect, it } from "vitest";
import { buildReminderIcs, escapeIcsText, foldIcsLine, latestSessionAt, nextReminderAt, parseReminderTime, shouldRemind } from "@/lib/reminders";

const local = (y: number, mo: number, d: number, h = 0, mi = 0, s = 0) => new Date(y, mo - 1, d, h, mi, s);

describe("nextReminderAt", () => {
  it("returns today when the time is still ahead", () => {
    expect(nextReminderAt("06:30", local(2026, 3, 11, 5, 0))).toEqual(local(2026, 3, 11, 6, 30));
  });
  it("returns tomorrow when the time has passed", () => {
    expect(nextReminderAt("06:30", local(2026, 3, 11, 7, 0))).toEqual(local(2026, 3, 12, 6, 30));
  });
  it("returns tomorrow when now equals the reminder time", () => {
    expect(nextReminderAt("06:30", local(2026, 3, 11, 6, 30))).toEqual(local(2026, 3, 12, 6, 30));
  });
  it("handles midnight and month/year rollover", () => {
    expect(nextReminderAt("00:00", local(2026, 12, 31, 23, 59, 59))).toEqual(local(2027, 1, 1, 0, 0));
    expect(nextReminderAt("23:59", local(2026, 3, 11, 0, 0))).toEqual(local(2026, 3, 11, 23, 59));
  });
  it("falls back to the default time for invalid input", () => {
    expect(parseReminderTime("25:99")).toEqual({ h: 6, m: 30 });
    expect(parseReminderTime("7:05")).toEqual({ h: 7, m: 5 });
  });
});

describe("shouldRemind", () => {
  const now = local(2026, 3, 11, 20, 0);
  it("reminds when there is no study yet", () => expect(shouldRemind(null, now)).toBe(true));
  it("skips when the learner studied today", () => expect(shouldRemind(local(2026, 3, 11, 0, 5).toISOString(), now)).toBe(false));
  it("reminds when the last study was yesterday", () => expect(shouldRemind(local(2026, 3, 10, 23, 59).toISOString(), now)).toBe(true));
  it("reminds on invalid timestamps", () => expect(shouldRemind("nope", now)).toBe(true));
  it("latestSessionAt picks the newest", () => {
    expect(latestSessionAt([{ at: "2026-03-01T10:00:00Z" }, { at: "2026-03-05T10:00:00Z" }, { at: "bad" }])).toBe("2026-03-05T10:00:00Z");
    expect(latestSessionAt([])).toBeNull();
  });
});

describe("ICS", () => {
  const ics = buildReminderIcs({
    time: "06:30",
    title: "TIBYAN: Quran study",
    description: "Calm minutes, with care; then rest.\nOpen: https://example.test/dashboard",
    url: "https://example.test/dashboard",
    startDate: local(2026, 3, 11, 15, 0),
    stamp: new Date(Date.UTC(2026, 2, 11, 8, 9, 10)),
  });
  const unfolded = ics.replace(/\r\n /g, "");
  const lines = unfolded.split("\r\n");

  it("uses CRLF line endings only", () => {
    expect(ics.endsWith("\r\n")).toBe(true);
    expect(ics.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
  });
  it("has one daily VEVENT with a display alarm at the event time", () => {
    expect(lines[0]).toBe("BEGIN:VCALENDAR");
    expect(lines).toContain("VERSION:2.0");
    expect(lines.filter((l) => l === "BEGIN:VEVENT")).toHaveLength(1);
    expect(lines).toContain("RRULE:FREQ=DAILY");
    expect(lines).toContain("UID:tibyan-daily-reminder@tibyan");
    expect(lines).toContain("DTSTART:20260311T063000");
    expect(lines).toContain("DTSTAMP:20260311T080910Z");
    const alarm = lines.slice(lines.indexOf("BEGIN:VALARM"), lines.indexOf("END:VALARM") + 1);
    expect(alarm).toContain("ACTION:DISPLAY");
    expect(alarm).toContain("TRIGGER:PT0M");
    expect(lines.at(-2)).toBe("END:VCALENDAR");
  });
  it("escapes commas, semicolons and newlines", () => {
    expect(escapeIcsText("a,b;c\nd\\e")).toBe("a\\,b\\;c\\nd\\\\e");
    expect(lines).toContain("DESCRIPTION:Calm minutes\\, with care\\; then rest.\\nOpen: https://example.test/dashboard");
  });
  it("folds long lines at 75 octets without splitting characters", () => {
    for (const l of ics.split("\r\n")) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
    const long = "DESCRIPTION:" + "دقائق هادئة مع القرآن ".repeat(10);
    const folded = foldIcsLine(long);
    expect(folded).toContain("\r\n ");
    for (const l of folded.split("\r\n")) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
    expect(folded.replace(/\r\n /g, "")).toBe(long);
    expect(foldIcsLine("SHORT:x")).toBe("SHORT:x");
  });
});
