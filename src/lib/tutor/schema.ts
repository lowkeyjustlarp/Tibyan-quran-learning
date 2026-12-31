import { z } from "zod";
import { UI_LANGS } from "@/lib/languages";
import { TRANSLATIONS } from "@/lib/quran/sources";
import type { TranslationId } from "@/lib/quran/types";

const TRANSLATION_IDS = TRANSLATIONS.map((t) => t.id) as [TranslationId, ...TranslationId[]];

export const MAX_MESSAGE_CHARS = 2000;
export const MAX_MESSAGES = 12;
export const MAX_BODY_BYTES = 40_000;

export const TUTOR_TASKS = ["explain", "vocab", "questions", "schedule", "reflect", "free"] as const;
export type TutorTask = (typeof TUTOR_TASKS)[number];

const message = z.object({
  role: z.enum(["user", "model"]),
  text: z.string().trim().min(1, "Message is empty.").max(MAX_MESSAGE_CHARS, `Messages are limited to ${MAX_MESSAGE_CHARS} characters.`),
});

export const tutorRequestSchema = z.object({
  messages: z
    .array(message)
    .min(1)
    .max(MAX_MESSAGES)
    .refine((m) => m[m.length - 1]?.role === "user", "The last message must come from the learner."),
  task: z.enum(TUTOR_TASKS),
  ayahKey: z
    .string()
    .regex(/^\d{1,3}:\d{1,3}$/, "ayahKey must look like 2:255")
    .optional(),
  translation: z.enum(TRANSLATION_IDS),
  language: z.enum(UI_LANGS),
  /** Wording style for the tutor's own explanations. */
  tone: z.enum(["formal", "friendly", "casual", "genalpha", "online", "poetic", "pirate", "zen"]).default("friendly"),
  /** Only sent when the learner explicitly chose to include a journal entry. */
  journalExcerpt: z.string().max(MAX_MESSAGE_CHARS).optional(),
  learner: z
    .object({
      dailyMinutes: z.number().int().min(1).max(600),
      level: z.enum(["beginner", "intermediate", "advanced"]),
      dueReviews: z.number().int().min(0).max(10_000),
      focuses: z.array(z.enum(["memorization", "understanding", "vocabulary", "revision"])).max(4),
    })
    .optional(),
});

export type TutorRequest = z.infer<typeof tutorRequestSchema>;

export interface TutorSource {
  label: string;
  detail: string;
}

export interface TutorResponse {
  answer: string;
  model: string;
  sources: TutorSource[];
  notes?: string[];
}
