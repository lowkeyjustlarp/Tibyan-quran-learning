import type { TranslationId } from "@/lib/quran/types";

export type Rating = "difficult" | "challenging" | "good" | "easy";
export type MemoStatus = "difficult" | "learning" | "familiar" | "mastered";
export type PracticeMode = "read" | "hide" | "ayah" | "missing" | "sequential";
export type GoalFocus = "memorization" | "understanding" | "vocabulary" | "revision";
export type Level = "beginner" | "intermediate" | "advanced";
export type LearningStyle = "reading" | "listening" | "recall" | "mix";
export type { UiLang } from "@/lib/languages";
import type { UiLang } from "@/lib/languages";
import type { Khatam } from "@/lib/khatam";
/** Wording style of the interface and the AI tutor. Never applied to scripture, translations or tafsir. */
export const TEXT_TONES = ["formal", "friendly", "casual", "genalpha", "online", "poetic", "pirate", "zen"] as const;
export type TextTone = (typeof TEXT_TONES)[number];

export const MUSHAF_PAPERS = ["cream", "white", "green", "night"] as const;
export type MushafPaper = (typeof MUSHAF_PAPERS)[number];

export interface SrsState {
  /** ISO date-time when the item is next due. */
  due: string;
  /** Current interval in days. */
  interval: number;
  ease: number;
  reps: number;
  lapses: number;
  lastReviewed: string | null;
}

export interface Preferences {
  displayName: string;
  uiLang: UiLang;
  tone: TextTone;
  translation: TranslationId;
  arabicSize: number; // px
  theme: "light" | "dark" | "system";
  palette: import("@/lib/theme").Palette;
  /** Turn animations down inside TIBYAN, in addition to the device setting. */
  reduceMotion: boolean;
  dailyMinutes: number;
  focuses: GoalFocus[];
  level: Level;
  style: LearningStyle;
  focusSurah: number | null;
  reciter: string;
  audioRepeat: number;
  autoAdvanceAudio: boolean;
  showTransliteration: boolean;
  tutorEnabled: boolean;
  tutorLanguage: UiLang;
  reminders: { enabled: boolean; time: string };
  onboarded: boolean;
  /** Page-by-page mushaf: the last page read and the paper colour. */
  mushaf: { page: number; paper: MushafPaper };
  khatam: Khatam | null;
  /** Plan items the learner dismissed today: { date: 'YYYY-MM-DD', ids: [...] } */
  planDismissed: { date: string; ids: string[] };
}

export interface Profile {
  prefs: Preferences;
  createdAt: string;
  updatedAt: string;
}

export interface Passage {
  id: string; // `${surah}:${from}-${to}`
  surah: number;
  from: number;
  to: number;
  status: MemoStatus;
  confidence: number | null; // 1–5 self-rating
  practiceCount: number;
  lastMode: PracticeMode;
  /** Ayah number where the learner stopped, for resuming. */
  resumeAyah: number;
  srs: SrsState | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewLog {
  id: string;
  passageId: string;
  kind: "passage" | "vocab";
  rating: Rating;
  at: string;
  prevInterval: number;
  nextInterval: number;
  nextDue: string;
}

export interface Bookmark {
  id: string; // ayah key "s:a"
  surah: number;
  ayah: number;
  note: string;
  createdAt: string;
}

export interface VocabWord {
  id: string;
  arabic: string;
  transliteration: string;
  meaning: string;
  meaningSource: string;
  root: string | null;
  ayahKey: string;
  position: number;
  lists: string[];
  srs: SrsState | null;
  createdAt: string;
}

export interface VocabList {
  id: string;
  name: string;
  createdAt: string;
}

export interface JournalEntry {
  id: string;
  title: string;
  body: string;
  ayahKey: string | null;
  surah: number | null;
  vocabIds: string[];
  sessionIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface PathProgress {
  id: string; // path id
  completedSteps: string[];
  startedAt: string;
  lastStepId: string | null;
  updatedAt: string;
}

export interface CustomPathStep {
  id: string;
  title: string;
  href: string;
  minutes: number;
}

export interface CustomPath {
  id: string;
  title: string;
  description: string;
  steps: CustomPathStep[];
  createdAt: string;
}

export type SessionType = "read" | "memorize" | "review" | "vocab" | "understand" | "tutor" | "journal";

export interface StudySession {
  id: string;
  type: SessionType;
  surah: number | null;
  from: number | null;
  to: number | null;
  ayahs: number;
  minutes: number;
  mode: string | null;
  at: string;
}

export type GoalMetric = "ayahsMemorized" | "reviewsWeekly" | "vocabLearned" | "minutesWeekly";

export interface Goal {
  id: string;
  title: string;
  metric: GoalMetric;
  target: number;
  createdAt: string;
}

export interface TutorMessage {
  role: "user" | "model";
  text: string;
  sources?: { label: string; detail: string }[];
  at: string;
}

export interface TutorChat {
  id: string;
  title: string;
  ayahKey: string | null;
  messages: TutorMessage[];
  updatedAt: string;
}

/**
 * A recurring weak point: a forgotten word or a difficult ayah. One record per
 * word/ayah, counting how often it was missed. `word` is the exact token from
 * the verified text, stored only so it can be shown without reloading the surah.
 */
export interface Mistake {
  id: string; // "s:a" for an ayah, "s:a:w<index>" for a word
  kind: "word" | "ayah";
  surah: number;
  ayah: number;
  wordIndex: number | null;
  word: string | null;
  count: number;
  firstAt: string;
  lastAt: string;
  /** Most recent occurrences (ISO), newest last, capped at 20. */
  history: string[];
  source: "missing" | "practice" | "review";
}

export interface Collections {
  passages: Passage;
  reviews: ReviewLog;
  bookmarks: Bookmark;
  vocab: VocabWord;
  vocabLists: VocabList;
  journal: JournalEntry;
  pathProgress: PathProgress;
  customPaths: CustomPath;
  sessions: StudySession;
  goals: Goal;
  tutorChats: TutorChat;
  mistakes: Mistake;
}

export type CollectionName = keyof Collections;

export const COLLECTIONS: CollectionName[] = [
  "passages",
  "reviews",
  "bookmarks",
  "vocab",
  "vocabLists",
  "journal",
  "pathProgress",
  "customPaths",
  "sessions",
  "goals",
  "tutorChats",
  "mistakes",
];

export type UserData = { [K in CollectionName]: Collections[K][] };

export const emptyUserData = (): UserData => ({
  passages: [],
  reviews: [],
  bookmarks: [],
  vocab: [],
  vocabLists: [],
  journal: [],
  pathProgress: [],
  customPaths: [],
  sessions: [],
  goals: [],
  tutorChats: [],
  mistakes: [],
});

export const defaultPreferences = (): Preferences => ({
  displayName: "",
  uiLang: "en",
  tone: "friendly",
  translation: "en.sahih",
  arabicSize: 32,
  theme: "system",
  palette: "emerald",
  reduceMotion: false,
  dailyMinutes: 15,
  focuses: ["memorization", "understanding"],
  level: "beginner",
  style: "mix",
  focusSurah: null,
  reciter: "ar.alafasy",
  audioRepeat: 1,
  autoAdvanceAudio: true,
  showTransliteration: false,
  tutorEnabled: true,
  tutorLanguage: "en",
  reminders: { enabled: false, time: "06:30" },
  onboarded: false,
  mushaf: { page: 1, paper: "cream" },
  khatam: null,
  planDismissed: { date: "", ids: [] },
});

export const passageId = (surah: number, from: number, to: number) => `${surah}:${from}-${to}`;

export const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
