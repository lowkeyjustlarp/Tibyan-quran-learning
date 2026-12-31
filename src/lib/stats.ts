import type { Goal, Passage, StudySession, UserData } from "@/lib/data/types";
import { isDue } from "@/lib/srs";
import { DAY_MS, dayKey, lastNDays, startOfWeek } from "@/lib/dates";
import { defineMessages, msg } from "@/lib/messages";

export interface Stats {
  ayahsPracticed: number;
  memorizedAyahs: number;
  learningAyahs: number;
  passagesTotal: number;
  statusCounts: Record<Passage["status"], number>;
  reviewsTotal: number;
  reviewsLast7: number;
  dueNow: number;
  reviewCompletion: number | null; // 0–1
  vocabTotal: number;
  vocabLearned: number;
  minutesTotal: number;
  minutesLast7: number;
  sessionsTotal: number;
  activeDaysLast30: number;
  daily: { day: string; minutes: number; sessions: number }[]; // last 7 days
  weekly: { weekStart: string; minutes: number; sessions: number; ayahs: number }[]; // last 8 weeks
  retention: { weekStart: string; goodShare: number | null; count: number }[];
  strong: Passage[];
  difficult: Passage[];
}

const ayahKeysOf = (surah: number | null, from: number | null, to: number | null): string[] => {
  if (!surah || !from) return [];
  const out: string[] = [];
  for (let a = from; a <= (to ?? from); a++) out.push(`${surah}:${a}`);
  return out;
};

export function computeStats(data: UserData, now: Date = new Date()): Stats {
  const practiced = new Set<string>();
  for (const s of data.sessions) {
    if (s.type === "read" || s.type === "memorize" || s.type === "review") ayahKeysOf(s.surah, s.from, s.to).forEach((k) => practiced.add(k));
  }
  for (const p of data.passages) ayahKeysOf(p.surah, p.from, p.to).forEach((k) => practiced.add(k));

  const memorized = new Set<string>();
  const learning = new Set<string>();
  const statusCounts = { difficult: 0, learning: 0, familiar: 0, mastered: 0 };
  for (const p of data.passages) {
    statusCounts[p.status]++;
    const target = p.status === "familiar" || p.status === "mastered" ? memorized : learning;
    ayahKeysOf(p.surah, p.from, p.to).forEach((k) => target.add(k));
  }
  for (const k of memorized) learning.delete(k);

  const t = now.getTime();
  const passageReviews = data.reviews.filter((r) => r.kind === "passage");
  const reviewsLast7 = passageReviews.filter((r) => t - new Date(r.at).getTime() < 7 * DAY_MS).length;
  const dueNow = data.passages.filter((p) => isDue(p.srs, now)).length;
  const reviewCompletion = reviewsLast7 + dueNow === 0 ? null : reviewsLast7 / (reviewsLast7 + dueNow);

  const days = lastNDays(7, now);
  const daily = days.map((day) => {
    const ss = data.sessions.filter((s) => dayKey(s.at) === day);
    return { day, minutes: ss.reduce((a, s) => a + s.minutes, 0), sessions: ss.length };
  });

  const thisWeek = startOfWeek(now);
  const weekly: Stats["weekly"] = [];
  const retention: Stats["retention"] = [];
  for (let i = 7; i >= 0; i--) {
    const start = new Date(thisWeek);
    start.setDate(start.getDate() - i * 7);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    const inWeek = (iso: string) => {
      const x = new Date(iso).getTime();
      return x >= start.getTime() && x < end.getTime();
    };
    const ss = data.sessions.filter((s) => inWeek(s.at));
    weekly.push({
      weekStart: dayKey(start),
      minutes: ss.reduce((a, s) => a + s.minutes, 0),
      sessions: ss.length,
      ayahs: ss.reduce((a, s) => a + s.ayahs, 0),
    });
    const rs = passageReviews.filter((r) => inWeek(r.at));
    retention.push({
      weekStart: dayKey(start),
      count: rs.length,
      goodShare: rs.length ? rs.filter((r) => r.rating === "good" || r.rating === "easy").length / rs.length : null,
    });
  }

  const activeDays = new Set(data.sessions.filter((s) => t - new Date(s.at).getTime() < 30 * DAY_MS).map((s) => dayKey(s.at)));

  const strong = data.passages
    .filter((p) => p.status === "mastered" || (p.srs && p.srs.reps >= 2 && p.srs.lapses === 0 && p.srs.ease >= 2.5))
    .sort((a, b) => (b.srs?.interval ?? 0) - (a.srs?.interval ?? 0))
    .slice(0, 6);
  const difficult = data.passages
    .filter((p) => p.status === "difficult" || (p.srs && (p.srs.lapses >= 2 || p.srs.ease < 2.1)))
    .sort((a, b) => (b.srs?.lapses ?? 0) - (a.srs?.lapses ?? 0))
    .slice(0, 6);

  return {
    ayahsPracticed: practiced.size,
    memorizedAyahs: memorized.size,
    learningAyahs: learning.size,
    passagesTotal: data.passages.length,
    statusCounts,
    reviewsTotal: passageReviews.length,
    reviewsLast7,
    dueNow,
    reviewCompletion,
    vocabTotal: data.vocab.length,
    vocabLearned: data.vocab.filter((w) => w.srs && (w.srs.reps >= 2 || w.srs.interval >= 3)).length,
    minutesTotal: data.sessions.reduce((a, s) => a + s.minutes, 0),
    minutesLast7: daily.reduce((a, d) => a + d.minutes, 0),
    sessionsTotal: data.sessions.length,
    activeDaysLast30: activeDays.size,
    daily,
    weekly,
    retention,
    strong,
    difficult,
  };
}

export const GOAL_METRICS: Record<Goal["metric"], { label: string; unit: string }> = {
  ayahsMemorized: { label: "Ayahs memorised (familiar or mastered)", unit: "ayahs" },
  reviewsWeekly: { label: "Reviews this week", unit: "reviews" },
  vocabLearned: { label: "Vocabulary learned", unit: "words" },
  minutesWeekly: { label: "Study minutes this week", unit: "min" },
};

export const goalMessages = defineMessages("goalMessages", {
  en: { ayahsMemorized: "Ayahs memorised (familiar or mastered)", reviewsWeekly: "Reviews this week", vocabLearned: "Vocabulary learned", minutesWeekly: "Study minutes this week", u_ayahs: "ayahs", u_reviews: "reviews", u_words: "words", u_min: "min" },
  id: { ayahsMemorized: "Ayat dihafal (lancar atau hafal)", reviewsWeekly: "Murajaah minggu ini", vocabLearned: "Kosakata dikuasai", minutesWeekly: "Menit belajar minggu ini", u_ayahs: "ayat", u_reviews: "murajaah", u_words: "kata", u_min: "mnt" },
  ar: { ayahsMemorized: "آيات محفوظة (مألوفة أو متقنة)", reviewsWeekly: "مراجعات هذا الأسبوع", vocabLearned: "مفردات متعلَّمة", minutesWeekly: "دقائق الدراسة هذا الأسبوع", u_ayahs: "آية", u_reviews: "مراجعة", u_words: "كلمة", u_min: "د" },
  ur: { ayahsMemorized: "حفظ شدہ آیات (مانوس یا پختہ)", reviewsWeekly: "اس ہفتے کی دہرائیاں", vocabLearned: "سیکھے گئے الفاظ", minutesWeekly: "اس ہفتے مطالعے کے منٹ", u_ayahs: "آیات", u_reviews: "دہرائیاں", u_words: "الفاظ", u_min: "منٹ" },
  tr: { ayahsMemorized: "Ezberlenen ayetler (tanıdık veya ezberlendi)", reviewsWeekly: "Bu haftaki tekrarlar", vocabLearned: "Öğrenilen kelimeler", minutesWeekly: "Bu haftaki çalışma dakikaları", u_ayahs: "ayet", u_reviews: "tekrar", u_words: "kelime", u_min: "dk" },
  ms: { ayahsMemorized: "Ayat dihafal (biasa atau hafal)", reviewsWeekly: "Ulang kaji minggu ini", vocabLearned: "Kosa kata dikuasai", minutesWeekly: "Minit belajar minggu ini", u_ayahs: "ayat", u_reviews: "ulang kaji", u_words: "perkataan", u_min: "min" },
  fr: { ayahsMemorized: "Versets mémorisés (familiers ou maîtrisés)", reviewsWeekly: "Révisions cette semaine", vocabLearned: "Vocabulaire acquis", minutesWeekly: "Minutes d'étude cette semaine", u_ayahs: "versets", u_reviews: "révisions", u_words: "mots", u_min: "min" },
  es: { ayahsMemorized: "Aleyas memorizadas (familiares o dominadas)", reviewsWeekly: "Repasos esta semana", vocabLearned: "Vocabulario aprendido", minutesWeekly: "Minutos de estudio esta semana", u_ayahs: "aleyas", u_reviews: "repasos", u_words: "palabras", u_min: "min" },
});

const UNIT_KEY = { ayahsMemorized: "u_ayahs", reviewsWeekly: "u_reviews", vocabLearned: "u_words", minutesWeekly: "u_min" } as const;

/** Goal metric label and unit in the learner's language. */
export function goalMetricText(metric: Goal["metric"], lang: string): { label: string; unit: string } {
  return { label: msg(goalMessages, lang, metric), unit: msg(goalMessages, lang, UNIT_KEY[metric]) };
}

export function goalValue(goal: Goal, stats: Stats, data: UserData, now: Date = new Date()): number {
  const weekStart = startOfWeek(now).getTime();
  switch (goal.metric) {
    case "ayahsMemorized":
      return stats.memorizedAyahs;
    case "vocabLearned":
      return stats.vocabLearned;
    case "reviewsWeekly":
      return data.reviews.filter((r) => new Date(r.at).getTime() >= weekStart).length;
    case "minutesWeekly":
      return data.sessions.filter((s) => new Date(s.at).getTime() >= weekStart).reduce((a, s) => a + s.minutes, 0);
  }
}

/* ─── Weekly report ─────────────────────────────────────────────────────── */

export interface WeeklyReport {
  weekStart: string; // YYYY-MM-DD (Monday)
  weekEnd: string; // YYYY-MM-DD (Sunday)
  minutes: number;
  sessions: number;
  activeDays: number;
  daily: { day: string; minutes: number }[];
  byType: Partial<Record<StudySession["type"], number>>; // minutes per activity
  ayahsPracticed: number;
  /** Ayahs in passages first saved this week that are now familiar or mastered. */
  newlyMemorized: number;
  /** Current total (familiar + mastered), for context. */
  memorizedTotal: number;
  reviews: number;
  ratings: Record<"difficult" | "challenging" | "good" | "easy", number>;
  vocabReviews: number;
  wordsMissed: number;
  ayahsFlagged: number;
  /** Passages that were hard this week: rated difficult/challenging, or with mistakes. */
  difficult: { passage: Passage; hardRatings: number; mistakes: number }[];
  previous: { minutes: number; reviews: number };
}

const inRange = (iso: string, a: number, b: number) => {
  const t = new Date(iso).getTime();
  return t >= a && t < b;
};

/** Summary of one Monday–Sunday week, computed only from stored activity. */
export function weeklyReport(data: UserData, weekStart: Date, now: Date = new Date()): WeeklyReport {
  const start = startOfWeek(weekStart);
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  const a = start.getTime();
  const b = end.getTime();
  const prevStart = a - 7 * DAY_MS;

  const sessions = data.sessions.filter((x) => inRange(x.at, a, b));
  const daily: WeeklyReport["daily"] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    const k = dayKey(d);
    daily.push({ day: k, minutes: sessions.filter((x) => dayKey(x.at) === k).reduce((m, x) => m + x.minutes, 0) });
  }
  const byType: WeeklyReport["byType"] = {};
  for (const x of sessions) byType[x.type] = (byType[x.type] ?? 0) + x.minutes;

  const practiced = new Set<string>();
  for (const x of sessions) if (x.type === "read" || x.type === "memorize" || x.type === "review") ayahKeysOf(x.surah, x.from, x.to).forEach((k) => practiced.add(k));

  const newly = new Set<string>();
  for (const p of data.passages) if (inRange(p.createdAt, a, b) && (p.status === "familiar" || p.status === "mastered")) ayahKeysOf(p.surah, p.from, p.to).forEach((k) => newly.add(k));

  const reviews = data.reviews.filter((r) => r.kind === "passage" && inRange(r.at, a, b));
  const ratings = { difficult: 0, challenging: 0, good: 0, easy: 0 };
  for (const r of reviews) ratings[r.rating]++;

  let wordsMissed = 0;
  let ayahsFlagged = 0;
  const mistakesByPassage = new Map<string, number>();
  for (const m of data.mistakes ?? []) {
    const n = m.history.filter((h) => inRange(h, a, b)).length;
    if (!n) continue;
    if (m.kind === "word") wordsMissed += n;
    else ayahsFlagged += n;
    for (const p of data.passages) if (p.surah === m.surah && m.ayah >= p.from && m.ayah <= p.to) mistakesByPassage.set(p.id, (mistakesByPassage.get(p.id) ?? 0) + n);
  }
  const hard = new Map<string, number>();
  for (const r of reviews) if (r.rating === "difficult" || r.rating === "challenging") hard.set(r.passageId, (hard.get(r.passageId) ?? 0) + 1);
  const difficult = data.passages
    .map((p) => ({ passage: p, hardRatings: hard.get(p.id) ?? 0, mistakes: mistakesByPassage.get(p.id) ?? 0 }))
    .filter((x) => x.hardRatings > 0 || x.mistakes > 0)
    .sort((x, y) => y.hardRatings * 2 + y.mistakes - (x.hardRatings * 2 + x.mistakes))
    .slice(0, 6);

  const prevSessions = data.sessions.filter((x) => inRange(x.at, prevStart, a));
  return {
    weekStart: dayKey(start),
    weekEnd: dayKey(new Date(b - DAY_MS)),
    minutes: sessions.reduce((m, x) => m + x.minutes, 0),
    sessions: sessions.length,
    activeDays: daily.filter((d) => d.minutes > 0).length || new Set(sessions.map((x) => dayKey(x.at))).size,
    daily,
    byType,
    ayahsPracticed: practiced.size,
    newlyMemorized: newly.size,
    memorizedTotal: computeStats(data, now).memorizedAyahs,
    reviews: reviews.length,
    ratings,
    vocabReviews: data.reviews.filter((r) => r.kind === "vocab" && inRange(r.at, a, b)).length,
    wordsMissed,
    ayahsFlagged,
    difficult,
    previous: {
      minutes: prevSessions.reduce((m, x) => m + x.minutes, 0),
      reviews: data.reviews.filter((r) => r.kind === "passage" && inRange(r.at, prevStart, a)).length,
    },
  };
}
