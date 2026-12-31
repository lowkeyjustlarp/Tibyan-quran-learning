import type { PathProgress, UserData } from "@/lib/data/types";
import { msg } from "@/lib/messages";
import { pathContent, type PathContentKey } from "@/messages/paths";

/**
 * Built-in learning paths. They are study plans made of app activities — not
 * religious certifications. Step descriptions describe activities only.
 */
export interface PathStep {
  id: string;
  title: string;
  description: string;
  minutes: number;
  href: string;
  /** Auto-completes the step from real stored activity. */
  check?: (data: UserData) => boolean;
}

export interface LearningPath {
  id: string;
  title: string;
  summary: string;
  level: "Beginner" | "All levels" | "Intermediate";
  steps: PathStep[];
}

export const hasPassageIn = (data: UserData, surah: number) => data.passages.some((p) => p.surah === surah);
export const reviewedPassageIn = (data: UserData, surah: number) => {
  const ids = new Set(data.passages.filter((p) => p.surah === surah).map((p) => p.id));
  return data.reviews.some((r) => r.kind === "passage" && ids.has(r.passageId));
};
export const studiedMeaning = (data: UserData, surah: number, ayah?: number) =>
  data.sessions.some((s) => s.type === "understand" && s.surah === surah && (ayah === undefined || (s.from ?? 0) <= ayah && (s.to ?? s.from ?? 0) >= ayah));
export const readSurah = (data: UserData, surah: number) => data.sessions.some((s) => (s.type === "read" || s.type === "memorize") && s.surah === surah);
export const reviewCount = (data: UserData) => data.reviews.filter((r) => r.kind === "passage").length;
export const reviewDays = (data: UserData) => new Set(data.reviews.filter((r) => r.kind === "passage").map((r) => r.at.slice(0, 10))).size;
export const vocabReviewCount = (data: UserData) => data.reviews.filter((r) => r.kind === "vocab").length;
const journalFor = (data: UserData, surah: number) => data.journal.some((j) => j.surah === surah || j.ayahKey?.startsWith(`${surah}:`));

export const LEARNING_PATHS: LearningPath[] = [
  {
    id: "basics",
    title: "Start with the Basics",
    summary: "Find your way around TIBYAN: read, listen, save and reflect on Al-Fatiha.",
    level: "Beginner",
    steps: [
      { id: "set-goal", title: "Set your daily study time", description: "Choose how many minutes a day you realistically have.", minutes: 2, href: "/settings#learning", check: (d) => d.sessions.length > 0 || d.goals.length > 0 },
      { id: "read-fatiha", title: "Read Al-Fatiha with a translation", description: "Open surah 1, read each ayah and its translation slowly.", minutes: 5, href: "/quran/1", check: (d) => readSurah(d, 1) || hasPassageIn(d, 1) },
      { id: "listen-fatiha", title: "Listen to a recitation", description: "Play the recitation of surah 1 and follow the Arabic text.", minutes: 3, href: "/quran/1" },
      { id: "bookmark", title: "Bookmark an ayah", description: "Save any ayah you want to come back to.", minutes: 1, href: "/quran/1", check: (d) => d.bookmarks.length > 0 },
      { id: "meaning", title: "Study the meaning of one ayah", description: "Open the Understanding studio for an ayah of Al-Fatiha and read the tafsir.", minutes: 6, href: "/understand?key=1:1", check: (d) => studiedMeaning(d, 1) },
      { id: "reflect", title: "Write your first reflection", description: "Note what stood out to you in your private journal.", minutes: 4, href: "/journal?new=1", check: (d) => d.journal.length > 0 },
    ],
  },
  {
    id: "memorization-habit",
    title: "Build a Memorization Habit",
    summary: "Memorise four short surahs in small sessions and let revision protect them.",
    level: "Beginner",
    steps: [
      { id: "m-112", title: "Memorise Surah Al-Ikhlas (112)", description: "Use hide & recall until you can recite it without looking.", minutes: 10, href: "/memorize?surah=112&from=1&to=4&mode=hide", check: (d) => hasPassageIn(d, 112) },
      { id: "m-113", title: "Memorise Surah Al-Falaq (113)", description: "Practise ayah by ayah, then the whole surah.", minutes: 12, href: "/memorize?surah=113&from=1&to=5&mode=ayah", check: (d) => hasPassageIn(d, 113) },
      { id: "m-114", title: "Memorise Surah An-Nas (114)", description: "Try sequential recall: say the next ayah before revealing it.", minutes: 12, href: "/memorize?surah=114&from=1&to=6&mode=sequential", check: (d) => hasPassageIn(d, 114) },
      { id: "m-108", title: "Memorise Surah Al-Kawthar (108)", description: "Use missing-word practice to check the details.", minutes: 8, href: "/memorize?surah=108&from=1&to=3&mode=missing", check: (d) => hasPassageIn(d, 108) },
      { id: "m-review", title: "Complete your first revision", description: "Review a memorised passage when it becomes due and rate honestly.", minutes: 5, href: "/revision", check: (d) => reviewCount(d) >= 1 },
      { id: "m-confidence", title: "Mark a passage as familiar or mastered", description: "Once recall feels steady, update the passage's status.", minutes: 3, href: "/memorize", check: (d) => d.passages.some((p) => p.status === "familiar" || p.status === "mastered") },
    ],
  },
  {
    id: "short-surahs",
    title: "Understand the Short Surahs",
    summary: "Read short surahs alongside a translation and a named tafsir, then reflect.",
    level: "All levels",
    steps: [
      { id: "u-103", title: "Study Surah Al-Asr (103)", description: "Read the translation and the tafsir for each ayah.", minutes: 8, href: "/understand?key=103:1", check: (d) => studiedMeaning(d, 103) },
      { id: "u-108", title: "Study Surah Al-Kawthar (108)", description: "Look at the word-by-word meanings and save new words.", minutes: 8, href: "/understand?key=108:1", check: (d) => studiedMeaning(d, 108) },
      { id: "u-112", title: "Study Surah Al-Ikhlas (112)", description: "Compare two translations and note the differences in wording.", minutes: 8, href: "/understand?key=112:1", check: (d) => studiedMeaning(d, 112) },
      { id: "u-107", title: "Study Surah Al-Ma'un (107)", description: "Read the tafsir and write down a question to ask a teacher.", minutes: 10, href: "/understand?key=107:1", check: (d) => studiedMeaning(d, 107) },
      { id: "u-reflect", title: "Reflect on a short surah", description: "Write a journal entry linked to one of these surahs.", minutes: 5, href: "/journal?new=1", check: (d) => [103, 107, 108, 112].some((s) => journalFor(d, s)) },
    ],
  },
  {
    id: "vocabulary",
    title: "Learn Quranic Arabic Vocabulary",
    summary: "Collect words from passages you study and review them with flashcards.",
    level: "All levels",
    steps: [
      { id: "v-first", title: "Save your first word", description: "Select a word in the Understanding studio and save it.", minutes: 3, href: "/understand?key=1:2", check: (d) => d.vocab.length >= 1 },
      { id: "v-5", title: "Build a list of 5 words", description: "Save words from Al-Fatiha or a surah you are memorising.", minutes: 6, href: "/understand?key=1:1", check: (d) => d.vocab.length >= 5 },
      { id: "v-list", title: "Create a personal word list", description: "Group words into a list that suits you.", minutes: 2, href: "/vocabulary", check: (d) => d.vocabLists.length >= 1 },
      { id: "v-cards", title: "Review 10 flashcards", description: "Rate each card honestly so the schedule adapts.", minutes: 5, href: "/vocabulary?mode=flashcards", check: (d) => vocabReviewCount(d) >= 10 },
      { id: "v-20", title: "Grow your collection to 20 words", description: "Keep saving words from passages you read.", minutes: 10, href: "/understand", check: (d) => d.vocab.length >= 20 },
    ],
  },
  {
    id: "revision-routine",
    title: "Build a Consistent Revision Routine",
    summary: "Turn revision into a calm, regular habit that protects what you memorised.",
    level: "Intermediate",
    steps: [
      { id: "r-passage", title: "Have at least one passage in revision", description: "Save a memorisation session so it enters your queue.", minutes: 10, href: "/memorize", check: (d) => d.passages.some((p) => p.srs) },
      { id: "r-5", title: "Complete 5 reviews", description: "Review passages as they become due.", minutes: 10, href: "/revision", check: (d) => reviewCount(d) >= 5 },
      { id: "r-days", title: "Review on 3 different days", description: "Short, spread-out sessions work better than one long one.", minutes: 15, href: "/revision", check: (d) => reviewDays(d) >= 3 },
      { id: "r-difficult", title: "Revisit a difficult passage", description: "Practise a passage you rated difficult with hide & recall.", minutes: 8, href: "/memorize", check: (d) => d.passages.some((p) => p.status === "difficult" && p.practiceCount > 1) },
      { id: "r-20", title: "Complete 20 reviews", description: "Keep going at your own pace — missing a day is fine.", minutes: 30, href: "/revision", check: (d) => reviewCount(d) >= 20 },
    ],
  },
  {
    id: "context",
    title: "Explore the Quran with Context",
    summary: "Read longer passages with named tafsir and use the tutor to review what you read.",
    level: "Intermediate",
    steps: [
      { id: "c-255", title: "Study Al-Baqarah 2:255 with tafsir", description: "Read the translation, word-by-word meanings and the tafsir.", minutes: 12, href: "/understand?key=2:255", check: (d) => studiedMeaning(d, 2, 255) },
      { id: "c-compare", title: "Compare two tafsirs on one ayah", description: "Switch between tafsir sources and note what each emphasises.", minutes: 10, href: "/understand?key=2:255" },
      { id: "c-96", title: "Study the opening of Surah Al-Alaq (96)", description: "Read 96:1–5 with a translation and tafsir.", minutes: 12, href: "/understand?key=96:1", check: (d) => studiedMeaning(d, 96) },
      { id: "c-tutor", title: "Ask the tutor a question about a passage", description: "Choose an ayah as context and ask about its wording.", minutes: 6, href: "/tutor?key=2:255", check: (d) => d.tutorChats.some((c) => c.ayahKey) },
      { id: "c-reflect", title: "Write a reflection on what you studied", description: "Link your journal entry to the ayah.", minutes: 5, href: "/journal?new=1", check: (d) => d.journal.some((j) => j.ayahKey) },
    ],
  },
];

const hasKey = (k: string): k is PathContentKey => k in pathContent.en;
const tr = (k: string, fallback: string, lang: string | null | undefined) => (hasKey(k) ? msg(pathContent, lang, k) : fallback);

/** Display label for a path level in the interface language. */
export function levelLabel(level: LearningPath["level"], lang: string | null | undefined): string {
  return tr(`level.${level}`, level, lang);
}

/**
 * A built-in path with its title, summary and step texts in the interface
 * language. Ids, links, minutes and step checks are unchanged. Paths without
 * translations (e.g. learner-made ones) are returned as they are.
 */
export function localizePath(path: LearningPath, lang: string | null | undefined): LearningPath {
  if (!hasKey(`${path.id}.title`)) return path;
  return {
    ...path,
    title: tr(`${path.id}.title`, path.title, lang),
    summary: tr(`${path.id}.summary`, path.summary, lang),
    steps: path.steps.map((s) => ({ ...s, title: tr(`${s.id}.title`, s.title, lang), description: tr(`${s.id}.desc`, s.description, lang) })),
  };
}

/** The built-in learning paths in the given interface language. */
export function learningPaths(lang: string | null | undefined): LearningPath[] {
  return LEARNING_PATHS.map((p) => localizePath(p, lang));
}

export function isStepDone(step: PathStep, progress: PathProgress | undefined, data: UserData): boolean {
  return Boolean(progress?.completedSteps.includes(step.id)) || Boolean(step.check?.(data));
}

export function pathProgress(path: { steps: PathStep[] }, progress: PathProgress | undefined, data: UserData) {
  const done = path.steps.filter((s) => isStepDone(s, progress, data)).length;
  const next = path.steps.find((s) => !isStepDone(s, progress, data)) ?? null;
  const minutesTotal = path.steps.reduce((a, s) => a + s.minutes, 0);
  const minutesLeft = path.steps.filter((s) => !isStepDone(s, progress, data)).reduce((a, s) => a + s.minutes, 0);
  return { done, total: path.steps.length, next, minutesTotal, minutesLeft };
}
