"use client";
import { Select as CSelect, Switch } from "@/components/controls";
import { LANGUAGES, UI_LANGS } from "@/lib/languages";
import Link from "next/link";
import { Fragment, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { useUserData } from "@/lib/data/UserDataProvider";
import { useSurah, useSurahList } from "@/lib/quran/hooks";
import { translationInfo } from "@/lib/quran/sources";
import { revisionQueue } from "@/lib/srs";
import { formatDate } from "@/lib/dates";
import { uid, type TutorChat, type TutorMessage, type UiLang } from "@/lib/data/types";
import { MAX_MESSAGE_CHARS, MAX_MESSAGES, type TutorResponse, type TutorTask } from "@/lib/tutor/schema";
import { Badge, Button, Card, Field, Input, LinkButton, Notice, PageHeader, Segmented, Select, SourceTag, Spinner, Textarea, cx } from "@/components/ui";
import { Icon } from "@/components/icons";
import { Splash } from "@/components/RequireLearner";
import { StudyTools } from "./StudyTools";
import { useMessages } from "@/lib/useMessages";
import { tutorMessages } from "@/messages/tutor";
import type { Vars } from "@/lib/messages";

type TutorKey = keyof typeof tutorMessages.en;
const TASKS: { id: TutorTask; label: TutorKey; starter: TutorKey }[] = [
  { id: "explain", label: "chipVocab", starter: "chipVocabStarter" },
  { id: "explain", label: "chipTranslation", starter: "chipTranslationStarter" },
  { id: "free", label: "chipTafsir", starter: "chipTafsirStarter" },
  { id: "questions", label: "chipQuestions", starter: "chipQuestionsStarter" },
  { id: "vocab", label: "chipPractice", starter: "chipPracticeStarter" },
  { id: "schedule", label: "chipSchedule", starter: "chipScheduleStarter" },
  { id: "reflect", label: "chipReflect", starter: "chipReflectStarter" },
];

/** Replaces {name} placeholders in a translated string with React nodes. */
function rich(s: string, nodes: Record<string, ReactNode>): ReactNode[] {
  return s.split(/(\{\w+\})/g).map((part, i) => {
    const k = part.match(/^\{(\w+)\}$/)?.[1];
    return <Fragment key={i}>{k && k in nodes ? nodes[k] : part}</Fragment>;
  });
}

/** Server-provided source labels (stored in chats in English) shown in the interface language. */
function sourceText(s: { label: string; detail: string }, t: (key: TutorKey, vars?: Vars) => string) {
  const quran = s.label.match(/^Quran (\d{1,3}:\d{1,3})$/);
  const label =
    s.label === "Note" ? t("srcNote") : s.label === "Translation" ? t("srcTranslation") : s.label === "Tafsir" ? t("srcTafsir") : s.label === "Word-by-word" ? t("srcWords") : quran ? t("srcQuran", { key: quran[1] }) : s.label;
  const arabic = s.detail.match(/^Arabic: (.+)$/);
  return { label, detail: arabic ? t("srcArabic", { name: arabic[1] }) : s.detail };
}

type AiStatus = { aiAvailable: boolean; limitPerWindow: number; windowMinutes: number } | null;

export default function TutorPage() {
  const t = useMessages(tutorMessages);
  return (
    <Suspense fallback={<Splash label={t("loading")} />}>
      <TutorInner />
    </Suspense>
  );
}

function parseKey(k: string | null): { surah: number; ayah: number } | null {
  const m = k?.match(/^(\d{1,3}):(\d{1,3})$/);
  return m ? { surah: Number(m[1]), ayah: Number(m[2]) } : null;
}

function TutorInner() {
  const params = useSearchParams();
  const { prefs } = useUserData();
  const t = useMessages(tutorMessages);
  const [ai, setAi] = useState<AiStatus>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const initial = parseKey(params.get("key"));
  const [ctx, setCtx] = useState<{ surah: number; ayah: number } | null>(initial);
  const [view, setView] = useState<"ai" | "tools">("ai");

  useEffect(() => {
    fetch("/api/tutor")
      .then((r) => r.json())
      .then((j: AiStatus) => setAi(j))
      .catch(() => setAiError("reach"));
  }, []);

  const aiUsable = Boolean(ai?.aiAvailable) && prefs.tutorEnabled;
  const effectiveView = aiUsable ? view : "tools";

  return (
    <>
      <PageHeader
        eyebrow={t("eyebrow")}
        title={t("title")}
        description={t("description")}
      />
      <Notice tone="warn" title={t("warnTitle")}>
        {t("warnBody")}
      </Notice>

      <div className="mt-6 grid gap-5 xl:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="space-y-5">
          <ContextPicker value={ctx} onChange={setCtx} />
          {aiUsable && (
            <Segmented<"ai" | "tools">
              label={t("modeLabel")}
              value={view}
              onChange={setView}
              options={[
                { value: "ai", label: t("modeAi") },
                { value: "tools", label: t("modeTools") },
              ]}
            />
          )}
        </aside>

        <div className="min-w-0">
          {ai === null && !aiError ? (
            <Spinner label={t("checking")} />
          ) : effectiveView === "ai" ? (
            <AiChat ctx={ctx} setCtx={setCtx} />
          ) : (
            <>
              {!prefs.tutorEnabled ? (
                <Notice title={t("offTitle")}>
                  {t("offBody")}{" "}
                  <Link className="font-semibold text-accent hover:underline" href="/settings#tutor">
                    {t("offLink")}
                  </Link>
                </Notice>
              ) : (
                <Notice title={t("limitedTitle")}>
                  {aiError ? t("errReach") : t("notConfigured")} {t("limitedBody")}
                  <details className="mt-2">
                    <summary className="cursor-pointer font-semibold text-ink">{t("setupSummary")}</summary>
                    <ol className="mt-2 list-decimal space-y-1 ps-5">
                      <li>{t("setupStep1")}</li>
                      <li>
                        {rich(t("setupStep2"), {
                          code: <code className="rounded bg-surface-2 px-1" dir="ltr">GEMINI_API_KEY=…</code>,
                          file: <code className="rounded bg-surface-2 px-1" dir="ltr">.env.local</code>,
                        })}
                      </li>
                      <li>{t("setupStep3")}</li>
                    </ol>
                  </details>
                </Notice>
              )}
              <div className="mt-5">
                <StudyTools ctx={ctx ?? { surah: 1, ayah: 1 }} />
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}

function ContextPicker({ value, onChange }: { value: { surah: number; ayah: number } | null; onChange: (v: { surah: number; ayah: number } | null) => void }) {
  const { data: surahs } = useSurahList();
  const { prefs } = useUserData();
  const surah = useSurah(value?.surah ?? null, prefs.translation);
  const count = surahs?.find((s) => s.number === value?.surah)?.ayahCount ?? 1;
  const ayah = surah.data?.ayahs.find((a) => a.n === value?.ayah);
  const tInfo = translationInfo(prefs.translation);
  const t = useMessages(tutorMessages);
  return (
    <Card className="!p-4">
      <h2 className="mb-3 text-sm font-semibold text-ink">{t("ctxTitle")}</h2>
      {value ? (
        <div className="space-y-3">
          <div className="grid grid-cols-[1fr_76px] gap-2">
            <Field label={t("surah")} htmlFor="ctx-surah">
              <Select id="ctx-surah" value={value.surah} onChange={(e) => onChange({ surah: Number(e.target.value), ayah: 1 })}>
                {(surahs ?? []).map((s) => (
                  <option key={s.number} value={s.number}>
                    {s.number}. {s.transliteration}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t("ayah")} htmlFor="ctx-ayah">
              <Input id="ctx-ayah" type="number" min={1} max={count} value={value.ayah} onChange={(e) => onChange({ surah: value.surah, ayah: Math.min(count, Math.max(1, Number(e.target.value) || 1)) })} />
            </Field>
          </div>
          {surah.loading && <Spinner />}
          {surah.error && <p className="text-xs text-danger">{surah.error}</p>}
          {ayah && (
            <div className="rounded-lg border border-line bg-surface-2/50 p-3">
              <p className="quran text-right text-[22px] text-ink" lang="ar">
                {ayah.ar}
              </p>
              <p className="mt-2 text-[13px] leading-relaxed text-ink"><span lang={translationInfo(prefs.translation).language}>{ayah.tr[prefs.translation]}</span></p>
              <p className="mt-1.5 text-[10.5px] text-ink-soft">
                {t("ctxRef", { key: `${value.surah}:${value.ayah}`, name: tInfo.name })}
              </p>
            </div>
          )}
          <Button size="sm" variant="ghost" onClick={() => onChange(null)}>
            {t("ctxRemove")}
          </Button>
        </div>
      ) : (
        <div>
          <p className="mb-3 text-xs leading-relaxed text-ink-soft">{t("ctxEmpty")}</p>
          <Button size="sm" variant="secondary" onClick={() => onChange({ surah: 1, ayah: 1 })}>
            <Icon.Plus className="h-4 w-4" /> {t("ctxChoose")}
          </Button>
        </div>
      )}
    </Card>
  );
}

function FormattedAnswer({ text }: { text: string }) {
  const inline = (s: string) =>
    s.split(/(\*\*[^*]+\*\*)/g).map((part, i) => (part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : <span key={i}>{part}</span>));
  const blocks = text.split(/\n{2,}/);
  return (
    <div className="space-y-3 text-[15px] leading-relaxed text-ink">
      {blocks.map((b, i) => {
        const lines = b.split("\n");
        if (lines.every((l) => /^\s*([-*•]|\d+\.)\s+/.test(l)))
          return (
            <ul key={i} className="list-disc space-y-1 pl-5">
              {lines.map((l, j) => (
                <li key={j}>{inline(l.replace(/^\s*([-*•]|\d+\.)\s+/, ""))}</li>
              ))}
            </ul>
          );
        return (
          <p key={i} className="whitespace-pre-wrap">
            {inline(b.replace(/^#+\s*/gm, ""))}
          </p>
        );
      })}
    </div>
  );
}

function AiChat({ ctx, setCtx }: { ctx: { surah: number; ayah: number } | null; setCtx: (v: { surah: number; ayah: number } | null) => void }) {
  const { prefs, data, put, remove, logSession } = useUserData();
  const t = useMessages(tutorMessages);
  const [chatId, setChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<TutorMessage[]>([]);
  const [task, setTask] = useState<TutorTask>("free");
  const [lang, setLang] = useState<UiLang>(prefs.tutorLanguage);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [includeJournal, setIncludeJournal] = useState(false);
  const [journalId, setJournalId] = useState<string>("");
  const endRef = useRef<HTMLDivElement>(null);
  const ayahKey = ctx ? `${ctx.surah}:${ctx.ayah}` : null;

  const chats = useMemo(() => [...data.tutorChats].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [data.tutorChats]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, busy]);

  const openChat = (c: TutorChat) => {
    setChatId(c.id);
    setMessages(c.messages);
    setError(null);
    const k = parseKey(c.ayahKey);
    setCtx(k);
  };
  const newChat = () => {
    setChatId(null);
    setMessages([]);
    setError(null);
    setInput("");
  };

  const send = async () => {
    const text = input.trim();
    if (!text || busy) return;
    if (text.length > MAX_MESSAGE_CHARS) return setError(t("errTooLong", { n: MAX_MESSAGE_CHARS }));
    const journal = includeJournal ? data.journal.find((j) => j.id === journalId) : undefined;
    if (includeJournal && !journal) return setError(t("errJournal"));
    setError(null);
    const userMsg: TutorMessage = { role: "user", text, at: new Date().toISOString() };
    const history = [...messages, userMsg];
    setMessages(history);
    setInput("");
    setBusy(true);
    try {
      const res = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: history.slice(-MAX_MESSAGES).map((m) => ({ role: m.role, text: m.text.slice(0, MAX_MESSAGE_CHARS) })),
          task,
          ayahKey: ayahKey ?? undefined,
          translation: prefs.translation,
          language: lang,
          tone: prefs.tone,
          journalExcerpt: journal ? `${journal.title}\n${journal.body}`.slice(0, MAX_MESSAGE_CHARS) : undefined,
          learner: { dailyMinutes: prefs.dailyMinutes, level: prefs.level, dueReviews: revisionQueue(data.passages).length, focuses: prefs.focuses },
        }),
      });
      const body = (await res.json().catch(() => ({}))) as Partial<TutorResponse> & { error?: string };
      if (!res.ok || !body.answer) throw new Error(body.error ?? t("errStatus", { status: res.status }));
      const sources = [...(body.sources ?? []), ...(body.notes ?? []).map((n) => ({ label: "Note", detail: n }))];
      const reply: TutorMessage = { role: "model", text: body.answer, sources, at: new Date().toISOString() };
      const all = [...history, reply];
      setMessages(all);
      const isNew = !chatId;
      const id = chatId ?? uid();
      setChatId(id);
      const existing = data.tutorChats.find((c) => c.id === id);
      await put("tutorChats", {
        id,
        title: existing?.title ?? text.slice(0, 70),
        ayahKey: existing?.ayahKey ?? ayahKey,
        messages: all.slice(-40),
        updatedAt: new Date().toISOString(),
      }).catch(() => {});
      if (isNew) await logSession({ type: "tutor", surah: ctx?.surah ?? null, from: ctx?.ayah ?? null, to: ctx?.ayah ?? null, ayahs: ctx ? 1 : 0, minutes: 3, mode: task }).catch(() => {});
    } catch (e) {
      setMessages(messages);
      setInput(text);
      setError(e instanceof Error ? e.message : t("errGeneric"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_220px]">
      <Card className="flex min-h-[520px] flex-col !p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
          <div className="flex items-center gap-2 text-sm">
            <Icon.Sparkle className="h-4 w-4 text-accent" />
            <span className="font-semibold text-ink">{t("modeAi")}</span>
            {ayahKey ? <Badge tone="gold">{t("groundedIn", { key: ayahKey })}</Badge> : <Badge>{t("noPassage")}</Badge>}
          </div>
          <CSelect size="sm" aria-label={t("answerLang")} className="w-auto min-w-[140px]" value={lang} onChange={(e) => setLang(e.target.value as UiLang)}>
            {UI_LANGS.map((l) => (
              <option key={l} value={l}>
                {LANGUAGES[l].native}
              </option>
            ))}
          </CSelect>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5" aria-live="polite">
          {messages.length === 0 && (
            <div className="py-6 text-center">
              <p className="font-display text-lg text-ink">{t("emptyTitle")}</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-ink-soft">{t("emptyBody")}</p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {TASKS.map((task) => (
                  <button
                    key={task.label}
                    type="button"
                    onClick={() => {
                      setTask(task.id);
                      setInput(t(task.starter));
                    }}
                    className="rounded-full border border-line-strong px-3.5 py-1.5 text-[13px] font-semibold text-ink-soft transition hover:border-accent hover:text-ink"
                  >
                    {t(task.label)}
                  </button>
                ))}
              </div>
            </div>
          )}
          {messages.map((m, i) =>
            m.role === "user" ? (
              <div key={i} className="flex justify-end">
                <p className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-[14.5px] text-on-primary">{m.text}</p>
              </div>
            ) : (
              <div key={i} className="max-w-[95%]">
                <SourceTag kind="ai">{t("aiTag")}</SourceTag>
                <div className="mt-2 rounded-2xl rounded-tl-md border border-line bg-surface-2/40 px-4 py-3">
                  <FormattedAnswer text={m.text} />
                </div>
                {m.sources && m.sources.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5" aria-label={t("sourcesUsed")}>
                    {m.sources.map((s, j) => {
                      const shown = sourceText(s, t);
                      return (
                        <span key={j} className={cx("rounded-md border px-2 py-0.5 text-[11px]", s.label === "Note" ? "border-accent/40 text-accent" : "border-line-strong text-ink-soft")}>
                          <strong className="font-semibold">{shown.label}:</strong> {shown.detail}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            ),
          )}
          {busy && <Spinner label={t("thinking")} />}
          <div ref={endRef} />
        </div>

        <div className="border-t border-line p-4">
          {error && (
            <div className="mb-3">
              <Notice tone="error">{error}</Notice>
            </div>
          )}
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <label className="text-xs text-ink-soft" htmlFor="tutor-task">
              {t("task")}
            </label>
            <Select id="tutor-task" className="!h-8 max-w-[220px] text-xs" value={task} onChange={(e) => setTask(e.target.value as TutorTask)}>
              <option value="free">{t("taskFree")}</option>
              <option value="explain">{t("taskExplain")}</option>
              <option value="questions">{t("taskQuestions")}</option>
              <option value="vocab">{t("taskVocab")}</option>
              <option value="schedule">{t("taskSchedule")}</option>
              <option value="reflect">{t("taskReflect")}</option>
            </Select>
            <Switch className="ms-auto" checked={includeJournal} onChange={setIncludeJournal} disabled={data.journal.length === 0} label={<span className="text-xs font-medium text-ink-soft">{t("includeJournal")}</span>} />
          </div>
          {includeJournal && (
            <div className="mb-2">
              <Select aria-label={t("journalSelect")} className="!h-8 text-xs" value={journalId} onChange={(e) => setJournalId(e.target.value)}>
                <option value="">{t("journalChoose")}</option>
                {data.journal.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.title || t("untitled")} · {formatDate(j.updatedAt, prefs.uiLang)}
                  </option>
                ))}
              </Select>
              <p className="mt-1 text-[11px] text-ink-soft">{t("journalNote")}</p>
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
            className="flex items-end gap-2"
          >
            <div className="flex-1">
              <label htmlFor="tutor-input" className="sr-only">
                {t("yourQuestion")}
              </label>
              <Textarea
                id="tutor-input"
                rows={2}
                value={input}
                maxLength={MAX_MESSAGE_CHARS}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                placeholder={ayahKey ? t("phAyah", { key: ayahKey }) : t("phGeneral")}
              />
              <p className="mt-1 text-end text-[10.5px] tabular-nums text-ink-soft">
                {input.length}/{MAX_MESSAGE_CHARS}
              </p>
            </div>
            <Button type="submit" disabled={busy || !input.trim()} className="mb-5">
              {t("send")}
            </Button>
          </form>
        </div>
      </Card>

      <Card className="!p-4 self-start">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-ink">{t("conversations")}</h2>
          <Button size="sm" variant="ghost" onClick={newChat}>
            <Icon.Plus className="h-4 w-4" /> {t("newChat")}
          </Button>
        </div>
        {chats.length === 0 ? (
          <p className="text-xs text-ink-soft">{t("noChats")}</p>
        ) : (
          <ul className="space-y-1">
            {chats.map((c) => (
              <li key={c.id} className={cx("group flex items-center gap-1 rounded-lg", c.id === chatId && "bg-surface-2")}>
                <button className="min-w-0 flex-1 px-2 py-1.5 text-start" onClick={() => openChat(c)}>
                  <span className="block truncate text-[13px] font-medium text-ink">{c.title}</span>
                  <span className="block text-[10.5px] text-ink-soft">
                    {c.ayahKey ? `${c.ayahKey} · ` : ""}
                    {formatDate(c.updatedAt, prefs.uiLang)}
                  </span>
                </button>
                <button
                  className="rounded p-1 text-ink-soft opacity-60 hover:text-danger group-hover:opacity-100"
                  aria-label={t("deleteChat", { title: c.title })}
                  onClick={() => {
                    remove("tutorChats", c.id).catch(() => {});
                    if (c.id === chatId) newChat();
                  }}
                >
                  <Icon.X className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <LinkButton href="/settings#tutor" size="sm" variant="ghost" className="mt-3 w-full">
          {t("tutorSettings")}
        </LinkButton>
      </Card>
    </div>
  );
}
