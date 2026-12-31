import { readFile } from "node:fs/promises";
import path from "node:path";
import { ApiError, GoogleGenAI } from "@google/genai";
import { tutorRequestSchema, MAX_BODY_BYTES, type TutorResponse, type TutorSource } from "@/lib/tutor/schema";
import { SlidingWindowLimiter, TUTOR_WINDOW_MS, tutorLimitFromEnv } from "@/lib/tutor/rateLimit";
import { buildContextPreamble, buildGroundingBlock, buildSystemInstruction } from "@/lib/tutor/prompt";
import { attemptTimeout, TUTOR_BUDGET_MS } from "@/lib/tutor/budget";
import { getTafsir, getWords, parseKey } from "@/lib/server/content";
import { TEXT_SOURCE, TAFSIRS, WORDS_SOURCE, translationInfo } from "@/lib/quran/sources";
import { langInfo } from "@/lib/languages";
import type { SurahData } from "@/lib/quran/types";

/** Tafsir lookups plus a model fallback can outlast a host's default time limit. */
export const maxDuration = 60;

const limiter = new SlidingWindowLimiter(tutorLimitFromEnv(), TUTOR_WINDOW_MS);
const DEFAULT_MODELS = "gemini-3.5-flash-lite,gemini-3.6-flash,gemini-3.5-flash";

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });

function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  return (fwd?.split(",")[0] ?? req.headers.get("x-real-ip") ?? "local").trim();
}

function models(): string[] {
  return (process.env.GEMINI_MODEL || DEFAULT_MODELS)
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
}

export async function GET() {
  return json({ aiAvailable: Boolean(process.env.GEMINI_API_KEY), limitPerWindow: tutorLimitFromEnv(), windowMinutes: TUTOR_WINDOW_MS / 60000 });
}

async function loadSurah(n: number): Promise<SurahData> {
  const file = path.join(process.cwd(), "public", "quran-data", "surah", `${n}.json`);
  return JSON.parse(await readFile(file, "utf8")) as SurahData;
}

export async function POST(req: Request) {
  const startedAt = Date.now();
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey)
    return json({ error: "The AI tutor is not configured on this server. Limited study mode is still available.", code: "not_configured" }, 503);

  const raw = await req.text();
  if (raw.length > MAX_BODY_BYTES) return json({ error: "Request is too large.", code: "too_large" }, 413);
  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(raw);
  } catch {
    return json({ error: "Request body must be JSON.", code: "invalid" }, 400);
  }
  const parsed = tutorRequestSchema.safeParse(parsedBody);
  if (!parsed.success) return json({ error: parsed.error.issues[0]?.message ?? "Invalid request.", code: "invalid" }, 400);
  const body = parsed.data;

  const rl = limiter.check(clientIp(req));
  if (!rl.allowed)
    return json({ error: `You've reached the tutor's limit for now. Please try again in about ${Math.ceil(rl.retryAfter / 60)} minute(s).`, code: "rate_limited" }, 429, { "Retry-After": String(rl.retryAfter) });

  // Retrieve verified material on the server — client-supplied scripture is never trusted.
  const sources: TutorSource[] = [];
  const notes: string[] = [];
  let grounding: string | null = null;
  if (body.ayahKey) {
    const key = parseKey(body.ayahKey);
    if (!key) return json({ error: "That ayah reference does not exist.", code: "invalid" }, 400);
    let surah: SurahData;
    try {
      surah = await loadSurah(key.surah);
    } catch {
      return json({ error: "Verified Quran data is missing on the server. Run npm run data:quran.", code: "data_missing" }, 500);
    }
    const ayah = surah.ayahs.find((a) => a.n === key.ayah);
    if (!ayah) return json({ error: "That ayah reference does not exist.", code: "invalid" }, 400);
    const tInfo = translationInfo(body.translation);
    // Tafsir the learner can read (Arabic, Indonesian), otherwise the English abridged Ibn Kathir.
    const tafsirId = langInfo(body.language).tafsir;
    const [tafsir, words] = await Promise.all([
      getTafsir(body.ayahKey, tafsirId).catch((e: Error) => {
        notes.push(`Tafsir unavailable: ${e.message}`);
        return null;
      }),
      getWords(body.ayahKey, langInfo(body.language).wordLang).catch((e: Error) => {
        notes.push(`Word-by-word unavailable: ${e.message}`);
        return null;
      }),
    ]);
    grounding = buildGroundingBlock({
      surah,
      ayah,
      translation: { text: ayah.tr[body.translation], name: tInfo.name, translator: tInfo.translator },
      tafsir,
      words: words?.words ?? null,
    });
    sources.push({ label: `Quran ${body.ayahKey}`, detail: `Arabic: ${TEXT_SOURCE.name}` });
    sources.push({ label: "Translation", detail: `${tInfo.name} (${tInfo.translator})` });
    if (tafsir) {
      const t = TAFSIRS.find((x) => x.id === tafsirId)!;
      sources.push({ label: "Tafsir", detail: `${t.name} — ${t.author}` });
    }
    if (words) sources.push({ label: "Word-by-word", detail: WORDS_SOURCE.name });
  }

  const systemInstruction = [
    buildSystemInstruction(body.language, body.tone),
    buildContextPreamble({ task: body.task, grounding, journalExcerpt: body.journalExcerpt, learner: body.learner }),
  ].join("\n\n");
  const contents = body.messages.map((m) => ({ role: m.role, parts: [{ text: m.text }] }));

  const ai = new GoogleGenAI({ apiKey });
  let lastError = "";
  let busy = false;
  const candidates = models();
  for (const [i, model] of candidates.entries()) {
    const timeout = AbortSignal.timeout(attemptTimeout(TUTOR_BUDGET_MS - (Date.now() - startedAt), candidates.length - i));
    try {
      const res = await ai.models.generateContent({
        model,
        contents,
        // The limit also covers the model's hidden thinking (often ~1000 tokens), so leave ample room for the answer.
        config: { systemInstruction, temperature: 0.4, maxOutputTokens: 6000, abortSignal: timeout },
      });
      const answer = res.text?.trim();
      if (!answer) {
        const reason = res.candidates?.[0]?.finishReason;
        return json(
          { error: reason === "SAFETY" ? "The AI declined to answer this request. Try rephrasing your question." : "The AI returned an empty answer. Please try again.", code: "empty" },
          502,
        );
      }
      const out: TutorResponse = { answer, model, sources, notes: notes.length ? notes : undefined };
      return json(out);
    } catch (e) {
      if (timeout.aborted) {
        lastError = `${model} took too long`;
        busy = true;
        continue;
      }
      if (e instanceof ApiError) {
        if (e.status === 404 || (e.status === 400 && /model/i.test(e.message))) {
          lastError = `Model ${model} unavailable`;
          continue; // try the next configured model
        }
        // Limits and outages apply per model, so another one may still answer.
        if (e.status === 429 || e.status >= 500) {
          lastError = `${model} returned ${e.status}`;
          busy = true;
          continue;
        }
        if (e.status === 401 || e.status === 403) {
          console.error("[tutor] Gemini rejected the API key", e.status);
          return json({ error: "The AI service rejected this server's credentials. The site owner needs to check GEMINI_API_KEY.", code: "auth" }, 502);
        }
        console.error("[tutor] Gemini error", e.status, e.message);
        return json({ error: "The AI service could not process this request.", code: "upstream" }, 502);
      }
      console.error("[tutor] network error", e);
      return json({ error: "Could not reach the AI service. Check the connection and try again.", code: "network" }, 502);
    }
  }
  console.error("[tutor] all models failed:", lastError);
  if (busy) return json({ error: "The AI service is busy or its usage limit was reached. Please try again later.", code: "upstream_limit" }, 429, { "Retry-After": "60" });
  return json({ error: "No configured Gemini model is available right now. Check GEMINI_MODEL in the server settings.", code: "model_unavailable" }, 502);
}
