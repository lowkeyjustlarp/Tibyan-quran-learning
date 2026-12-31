import { dayKey } from "@/lib/dates";

/**
 * Daily study reminders — pure helpers (no DOM). Delivery lives in
 * src/components/reminders/*. All times are the learner's local time.
 */

export const DEFAULT_REMINDER_TIME = "06:30";

/** Parses "HH:MM" (24h). Invalid input falls back to the default time. */
export function parseReminderTime(time: string | null | undefined): { h: number; m: number } {
  const match = /^(\d{1,2}):(\d{2})$/.exec((time ?? "").trim());
  if (match) {
    const h = Number(match[1]);
    const m = Number(match[2]);
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) return { h, m };
  }
  const [h, m] = DEFAULT_REMINDER_TIME.split(":").map(Number);
  return { h, m };
}

/** The reminder moment on `now`'s local calendar day. */
export function reminderTimeOn(time: string, now: Date): Date {
  const { h, m } = parseReminderTime(time);
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0, 0);
}

/** Next reminder moment: today if still ahead of `now`, otherwise tomorrow (local time, DST-safe). */
export function nextReminderAt(time: string, now: Date): Date {
  const today = reminderTimeOn(time, now);
  if (today.getTime() > now.getTime()) return today;
  const { h, m } = parseReminderTime(time);
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, h, m, 0, 0);
}

/** Remind only if the learner hasn't studied yet today (local day). */
export function shouldRemind(lastStudyIso: string | null, now: Date): boolean {
  if (!lastStudyIso) return true;
  const last = new Date(lastStudyIso);
  if (Number.isNaN(last.getTime())) return true;
  return dayKey(last) !== dayKey(now);
}

/** Most recent study session timestamp, or null. */
export function latestSessionAt(sessions: readonly { at: string }[]): string | null {
  let best: string | null = null;
  let bestT = -Infinity;
  for (const s of sessions) {
    const t = new Date(s.at).getTime();
    if (!Number.isNaN(t) && t > bestT) {
      bestT = t;
      best = s.at;
    }
  }
  return best;
}

/* ─── iCalendar (RFC 5545) ─────────────────────────────────────────────── */

export const REMINDER_ICS_UID = "tibyan-daily-reminder@tibyan";

/** Escapes a TEXT value: backslash, semicolon, comma and newlines. */
export function escapeIcsText(s: string): string {
  return s
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n|\r|\n/g, "\\n");
}

const utf8Len = (ch: string) => new TextEncoder().encode(ch).length;

/**
 * Folds a content line so no physical line exceeds 75 octets (UTF-8),
 * never splitting a multi-byte character. Continuations start with a space.
 */
export function foldIcsLine(line: string): string {
  const out: string[] = [];
  let cur = "";
  let curLen = 0;
  let limit = 75;
  for (const ch of line) {
    const n = utf8Len(ch);
    if (curLen + n > limit) {
      out.push(cur);
      cur = " ";
      curLen = 1;
      limit = 75;
    }
    cur += ch;
    curLen += n;
  }
  out.push(cur);
  return out.join("\r\n");
}

const pad = (n: number) => String(n).padStart(2, "0");
/** Floating local date-time (no "Z", no TZID): fires at this wall-clock time in any zone. */
const floating = (d: Date) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
const utcStamp = (d: Date) =>
  `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;

export interface ReminderIcsOptions {
  /** "HH:MM" local time. */
  time: string;
  /** Translated event title. */
  title: string;
  /** Translated event description. */
  description: string;
  /** Absolute URL opened from the event. */
  url: string;
  /** First day of the series (its local calendar date is used). */
  startDate: Date;
  /** DTSTAMP (creation time); defaults to now. */
  stamp?: Date;
}

/** A VCALENDAR with one daily repeating VEVENT and a display alarm at the event time. */
export function buildReminderIcs({ time, title, description, url, startDate, stamp = new Date() }: ReminderIcsOptions): string {
  const start = reminderTimeOn(time, startDate);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//TIBYAN//Daily Reminder//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${REMINDER_ICS_UID}`,
    `DTSTAMP:${utcStamp(stamp)}`,
    `DTSTART:${floating(start)}`,
    "DURATION:PT15M",
    "RRULE:FREQ=DAILY",
    `SUMMARY:${escapeIcsText(title)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    `URL:${url}`,
    "TRANSP:TRANSPARENT",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeIcsText(title)}`,
    "TRIGGER:PT0M",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(foldIcsLine).join("\r\n") + "\r\n";
}
