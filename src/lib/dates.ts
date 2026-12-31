import { langInfo } from "@/lib/languages";

export const DAY_MS = 86_400_000;

/** Local calendar date as YYYY-MM-DD. */
export function dayKey(d: Date | string): string {
  const x = typeof d === "string" ? new Date(d) : d;
  const m = String(x.getMonth() + 1).padStart(2, "0");
  const day = String(x.getDate()).padStart(2, "0");
  return `${x.getFullYear()}-${m}-${day}`;
}

/** Monday-based start of week (local time). */
export function startOfWeek(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  const dow = (x.getDay() + 6) % 7;
  x.setDate(x.getDate() - dow);
  return x;
}

export function lastNDays(n: number, now: Date = new Date()): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - i);
    out.push(dayKey(d));
  }
  return out;
}

export function formatDate(iso: string, lang: string = "en", opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) {
  return new Intl.DateTimeFormat(langInfo(lang).locale, opts).format(new Date(iso));
}

export function relativeDay(iso: string, now: Date = new Date(), lang: string = "en"): string {
  const a = new Date(iso);
  a.setHours(0, 0, 0, 0);
  const b = new Date(now);
  b.setHours(0, 0, 0, 0);
  const diff = Math.round((a.getTime() - b.getTime()) / DAY_MS);
  const rtf = new Intl.RelativeTimeFormat(langInfo(lang).locale, { numeric: "auto" });
  if (Math.abs(diff) < 7) return rtf.format(diff, "day");
  if (Math.abs(diff) < 60) return rtf.format(Math.round(diff / 7), "week");
  return rtf.format(Math.round(diff / 30), "month");
}
