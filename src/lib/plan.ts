import type { Preferences, UserData, Passage } from "@/lib/data/types";
import type { SurahMeta } from "@/lib/quran/types";
import { isDue, revisionQueue, startOfDay } from "@/lib/srs";
import { DAY_MS, dayKey } from "@/lib/dates";
import { msg, plural, type Vars } from "@/lib/messages";
import { planMessages } from "@/messages/plan";

type PlanKey = keyof typeof planMessages.en;
const tr = (lang: string, key: PlanKey, vars?: Vars) => msg(planMessages, lang, key, vars);
const trn = (lang: string, key: PlanKey, n: number, vars?: Vars) => plural(msg(planMessages, lang, key, { n, ...vars }), n);

export type PlanKind = "review" | "memorize" | "vocab" | "understand" | "reflect" | "read";

export interface PlanItem {
  id: string;
  kind: PlanKind;
  title: string;
  detail: string;
  minutes: number;
  href: string;
  /** Plain-language explanation of why this was suggested. */
  reason: string;
}

export interface DailyPlan {
  budget: number;
  total: number;
  items: PlanItem[];
  notes: string[];
}

const AYAHS_PER_MINUTE = { beginner: 0.35, intermediate: 0.55, advanced: 0.9 } as const;
const STARTER_SURAHS = [1, 112, 113, 114, 108, 103];

const passageMinutes = (p: Passage) => Math.max(1, Math.round((p.to - p.from + 1) * 0.6));

function nameOf(surahs: SurahMeta[] | null, n: number, lang = "en") {
  return surahs?.find((s) => s.number === n)?.transliteration ?? tr(lang, "surahN", { n });
}

function ayahCountOf(surahs: SurahMeta[] | null, n: number): number | null {
  return surahs?.find((s) => s.number === n)?.ayahCount ?? null;
}

/** Share of difficult ratings in the last 7 days (0–1), or null with too little data. */
export function recentDifficulty(data: UserData, now: Date): number | null {
  const since = now.getTime() - 7 * DAY_MS;
  const recent = data.reviews.filter((r) => r.kind === "passage" && new Date(r.at).getTime() >= since);
  if (recent.length < 3) return null;
  return recent.filter((r) => r.rating === "difficult").length / recent.length;
}

/** Picks the next new range to memorise, continuing from the learner's own progress. */
export function suggestNextRange(
  prefs: Preferences,
  data: UserData,
  surahs: SurahMeta[] | null,
  ayahBudget: number,
  lang: string = prefs.uiLang,
): { surah: number; from: number; to: number; why: string } {
  const covered = (s: number) => {
    const set = new Set<number>();
    for (const p of data.passages) if (p.surah === s) for (let a = p.from; a <= p.to; a++) set.add(a);
    return set;
  };
  const candidates = prefs.focusSurah ? [prefs.focusSurah, ...STARTER_SURAHS] : STARTER_SURAHS;
  for (const s of candidates) {
    const count = ayahCountOf(surahs, s);
    if (!count) continue;
    const done = covered(s);
    let first = 1;
    while (first <= count && done.has(first)) first++;
    if (first > count) continue;
    const to = Math.min(count, first + Math.max(1, ayahBudget) - 1);
    const name = nameOf(surahs, s, lang);
    const why =
      s === prefs.focusSurah
        ? tr(lang, "whyFocus", { name, n: first })
        : done.size > 0
          ? tr(lang, "whyContinues", { name })
          : tr(lang, "whyShort", { name });
    return { surah: s, from: first, to, why };
  }
  return { surah: 1, from: 1, to: Math.min(7, ayahBudget), why: tr(lang, "whyStart") };
}

export function generateDailyPlan(
  prefs: Preferences,
  data: UserData,
  surahs: SurahMeta[] | null,
  now: Date = new Date(),
  lang: string = prefs.uiLang,
): DailyPlan {
  const name = (n: number) => nameOf(surahs, n, lang);
  const range = (from: number, to: number) => (from === to ? String(from) : `${from}–${to}`);
  const budget = Math.max(5, prefs.dailyMinutes);
  let remaining = budget;
  const items: PlanItem[] = [];
  const notes: string[] = [];
  const focuses = new Set(prefs.focuses);

  // 1. Reviews that are due — protect what has already been learned.
  const queue = revisionQueue(data.passages, now, data.mistakes);
  if (queue.length) {
    const share = focuses.has("revision") || focuses.has("memorization") ? 0.6 : 0.4;
    const cap = Math.max(passageMinutes(queue[0]), Math.floor(budget * share));
    let mins = 0;
    let count = 0;
    for (const p of queue) {
      const m = passageMinutes(p);
      if (mins + m > cap) break;
      mins += m;
      count++;
    }
    mins = Math.min(mins, remaining);
    const overdue = queue.filter((p) => p.srs && new Date(p.srs.due).getTime() < startOfDay(now).getTime()).length;
    items.push({
      id: "review",
      kind: "review",
      title: count === queue.length ? trn(lang, "reviewAll", count) : tr(lang, "reviewSome", { count, total: queue.length }),
      detail: queue
        .slice(0, count)
        .map((p) => `${name(p.surah)} ${p.from}–${p.to}`)
        .join(", "),
      minutes: mins,
      href: "/revision",
      reason: overdue > 0 ? trn(lang, "reasonOverdue", overdue) : tr(lang, "reasonScheduled"),
    });
    remaining -= mins;
  }

  // 2. Memorisation — resume unfinished work before starting something new.
  if (focuses.has("memorization") && remaining >= 3) {
    const difficulty = recentDifficulty(data, now);
    let rate = AYAHS_PER_MINUTE[prefs.level];
    if (difficulty !== null && difficulty > 0.4) {
      rate /= 2;
      notes.push(tr(lang, "noteHarder"));
    }
    const mins = Math.min(remaining, Math.max(3, Math.round(budget * (focuses.size > 1 ? 0.45 : 0.8))));
    const inProgress = data.passages
      .filter((p) => (p.status === "learning" || p.status === "difficult") && !isDue(p.srs, now))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
    const mode = prefs.style === "recall" || prefs.style === "mix" ? "hide" : "read";
    if (inProgress) {
      items.push({
        id: `memorize:${inProgress.id}`,
        kind: "memorize",
        title: tr(lang, "continueTitle", { name: name(inProgress.surah), range: `${inProgress.from}–${inProgress.to}` }),
        detail: tr(lang, "resumeAt", { n: inProgress.resumeAyah }),
        minutes: mins,
        href: `/memorize?surah=${inProgress.surah}&from=${inProgress.from}&to=${inProgress.to}&mode=${mode}`,
        reason: tr(lang, "continueReason", { status: tr(lang, `status_${inProgress.status}`) }),
      });
    } else {
      const ayahBudget = Math.max(1, Math.min(10, Math.round(mins * rate)));
      const next = suggestNextRange(prefs, data, surahs, ayahBudget, lang);
      items.push({
        id: `memorize:${next.surah}:${next.from}-${next.to}`,
        kind: "memorize",
        title: tr(lang, "memoriseTitle", { name: name(next.surah), range: range(next.from, next.to) }),
        detail: trn(lang, "memoriseDetail", next.to - next.from + 1, { mode: tr(lang, mode === "hide" ? "modeHide" : "modeRead") }),
        minutes: mins,
        href: `/memorize?surah=${next.surah}&from=${next.from}&to=${next.to}&mode=${mode}`,
        reason: tr(lang, "memoriseReason", { why: next.why, mins, level: tr(lang, `level_${prefs.level}`) }),
      });
    }
    remaining -= mins;
  }

  // 3. Vocabulary due for review, or a nudge to start saving words.
  const vocabDue = data.vocab.filter((w) => isDue(w.srs, now));
  if (remaining >= 2 && vocabDue.length) {
    const mins = Math.min(remaining, Math.max(2, Math.ceil(vocabDue.length * 0.3)));
    items.push({
      id: "vocab",
      kind: "vocab",
      title: trn(lang, "vocabTitle", vocabDue.length),
      detail: tr(lang, "vocabDetail"),
      minutes: mins,
      href: "/vocabulary?mode=flashcards",
      reason: tr(lang, "vocabReason"),
    });
    remaining -= mins;
  } else if (remaining >= 4 && focuses.has("vocabulary") && data.vocab.length < 5) {
    items.push({
      id: "vocab-start",
      kind: "understand",
      title: tr(lang, "vocabStartTitle"),
      detail: tr(lang, "vocabStartDetail"),
      minutes: 4,
      href: "/understand?key=1:1",
      reason: tr(lang, "vocabStartReason"),
    });
    remaining -= 4;
  }

  // 4. Understanding.
  if (focuses.has("understanding") && remaining >= 4) {
    const anchor = items.find((i) => i.kind === "memorize")?.href.match(/surah=(\d+)&from=(\d+)/);
    const key = anchor ? `${anchor[1]}:${anchor[2]}` : prefs.focusSurah ? `${prefs.focusSurah}:1` : "1:1";
    const mins = Math.min(remaining, 6);
    items.push({
      id: `understand:${key}`,
      kind: "understand",
      title: tr(lang, "understandTitle", { name: name(Number(key.split(":")[0])), ayah: key.split(":")[1] }),
      detail: tr(lang, "understandDetail"),
      minutes: mins,
      href: `/understand?key=${key}`,
      reason: anchor ? tr(lang, "understandReasonAnchor") : tr(lang, "understandReasonGoal"),
    });
    remaining -= mins;
  }

  // 5. A short reflection if there is room.
  if (remaining >= 3 && (prefs.style === "mix" || focuses.has("understanding"))) {
    items.push({
      id: "reflect",
      kind: "reflect",
      title: tr(lang, "reflectTitle"),
      detail: tr(lang, "reflectDetail"),
      minutes: Math.min(remaining, 3),
      href: "/journal?new=1",
      reason: tr(lang, "reflectReason"),
    });
    remaining -= Math.min(remaining, 3);
  }

  if (!items.length) {
    items.push({
      id: "read",
      kind: "read",
      title: tr(lang, "readTitle"),
      detail: tr(lang, "readDetail"),
      minutes: Math.min(budget, 10),
      href: prefs.focusSurah ? `/quran/${prefs.focusSurah}` : "/quran/1",
      reason: tr(lang, "readReason"),
    });
  }

  const dismissed = prefs.planDismissed.date === dayKey(now) ? new Set(prefs.planDismissed.ids) : new Set<string>();
  const visible = items.filter((i) => !dismissed.has(i.id));
  return { budget, total: visible.reduce((s, i) => s + i.minutes, 0), items: visible, notes };
}
