"use client";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useUserData } from "@/lib/data/UserDataProvider";
import { useT } from "@/lib/i18n";
import { formatInterval, isDue, previewIntervals, RATINGS } from "@/lib/srs";
import { normalizeArabic, hasArabic } from "@/lib/quran/search";
import { mulberry32 } from "@/lib/practice";
import { uid, type Rating, type VocabWord } from "@/lib/data/types";
import { Badge, Button, Card, Dialog, EmptyState, Input, LinkButton, Notice, PageHeader, ProgressBar, SectionTitle, Segmented, Select, cx } from "@/components/ui";
import { Icon } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { useMessages } from "@/lib/useMessages";
import { vocabularyMessages } from "@/messages/vocabulary";

type Mode = "words" | "flashcards" | "quiz" | "lists";
const MODES: Mode[] = ["words", "flashcards", "quiz", "lists"];

const learned = (w: VocabWord) => !!w.srs && (w.srs.reps >= 2 || w.srs.interval >= 3);
/** Whole minutes since a start timestamp (at least one). */
const minutesSince = (start: number) => Math.max(1, Math.round((Date.now() - start) / 60000));
const isNew = (w: VocabWord) => !w.srs || w.srs.reps === 0;

export function VocabularyTrainer() {
  const params = useSearchParams();
  const router = useRouter();
  const { data } = useUserData();
  const m = useMessages(vocabularyMessages);
  const raw = params.get("mode") as Mode | null;
  const mode: Mode = raw && MODES.includes(raw) ? raw : "words";
  const setMode = (m: Mode) => router.replace(m === "words" ? "/vocabulary" : `/vocabulary?mode=${m}`, { scroll: false });

  const total = data.vocab.length;
  const learnedCount = data.vocab.filter(learned).length;
  const dueCount = data.vocab.filter((w) => isDue(w.srs)).length;

  return (
    <div>
      <PageHeader
        eyebrow={m("eyebrow")}
        title={m("title")}
        description={m("description")}
      />
      <div className="mb-6 grid grid-cols-3 gap-3">
        {[
          [m("statSaved"), total],
          [m("statLearned"), learnedCount],
          [m("statDue"), dueCount],
        ].map(([label, v]) => (
          <Card key={label as string} as="div" className="!p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">{label}</p>
            <p className="mt-1 font-display text-3xl text-ink tabular-nums">{v}</p>
          </Card>
        ))}
      </div>
      {total > 0 && <ProgressBar className="mb-6" value={learnedCount} max={total} label={m("progressLabel")} />}

      <div className="mb-6">
        <Segmented
          label={m("modeLabel")}
          value={mode}
          onChange={setMode}
          options={[
            { value: "words", label: m("modeWords") },
            { value: "flashcards", label: `${m("modeFlashcards")}${dueCount ? ` · ${dueCount}` : ""}` },
            { value: "quiz", label: m("modeQuiz") },
            { value: "lists", label: m("modeLists") },
          ]}
        />
      </div>

      {total === 0 && mode !== "lists" ? (
        <EmptyState title={m("emptyTitle")} action={<LinkButton href="/understand?key=1:1">{m("emptyAction")}</LinkButton>}>
          {m("emptyBody")}
        </EmptyState>
      ) : mode === "words" ? (
        <WordsTab />
      ) : mode === "flashcards" ? (
        <FlashcardsTab />
      ) : mode === "quiz" ? (
        <QuizTab />
      ) : (
        <ListsTab />
      )}
    </div>
  );
}

function WordsTab() {
  const { data, put, remove, prefs } = useUserData();
  const toast = useToast();
  const m = useMessages(vocabularyMessages);
  const [q, setQ] = useState("");
  const [list, setList] = useState("all");
  const [status, setStatus] = useState<"all" | "due" | "new" | "learned">("all");
  const [confirm, setConfirm] = useState<VocabWord | null>(null);

  const words = useMemo(() => {
    const query = q.trim();
    const nq = hasArabic(query) ? normalizeArabic(query) : query.toLowerCase();
    return data.vocab
      .filter((w) => {
        if (list !== "all" && !w.lists.includes(list)) return false;
        if (status === "due" && !isDue(w.srs)) return false;
        if (status === "new" && !isNew(w)) return false;
        if (status === "learned" && !learned(w)) return false;
        if (!query) return true;
        if (hasArabic(query)) return normalizeArabic(w.arabic).includes(nq);
        return w.meaning.toLowerCase().includes(nq) || w.transliteration.toLowerCase().includes(nq) || w.ayahKey.includes(nq);
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [data.vocab, q, list, status]);

  const toggleList = async (w: VocabWord, listId: string) => {
    const lists = w.lists.includes(listId) ? w.lists.filter((l) => l !== listId) : [...w.lists, listId];
    await put("vocab", { ...w, lists }).catch(() => {});
  };

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end gap-3">
        <label className="relative min-w-[220px] flex-1">
          <span className="sr-only">{m("searchWords")}</span>
          <Icon.Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
          <Input className="ps-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder={m("searchPlaceholder")} />
        </label>
        <label className="text-sm">
          <span className="sr-only">{m("filterList")}</span>
          <Select value={list} onChange={(e) => setList(e.target.value)}>
            <option value="all">{m("allLists")}</option>
            {data.vocabLists.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </Select>
        </label>
        <Segmented
          size="sm"
          label={m("filterStatus")}
          value={status}
          onChange={setStatus}
          options={[
            { value: "all", label: m("all") },
            { value: "due", label: m("due") },
            { value: "new", label: m("new") },
            { value: "learned", label: m("learned") },
          ]}
        />
      </div>
      {words.length === 0 ? (
        <EmptyState title={m("noMatchTitle")}>{m("noMatchBody")}</EmptyState>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {words.map((w) => (
            <Card as="li" key={w.id} className="!p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold text-ink">{w.meaning}</p>
                  <p className="text-sm italic text-ink-soft">{w.transliteration || "—"}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {isDue(w.srs) ? <Badge tone="gold">{m("due")}</Badge> : learned(w) ? <Badge tone="green">{m("learned")}</Badge> : <Badge>{m("new")}</Badge>}
                    <Link href={`/understand?key=${w.ayahKey}`} className="text-xs font-semibold text-accent hover:underline">
                      {m("ayahWord", { key: w.ayahKey, n: w.position })}
                    </Link>
                  </div>
                </div>
                <p className="quran shrink-0 text-[30px] leading-[1.6] text-ink" lang="ar">
                  {w.arabic}
                </p>
              </div>
              <p className="mt-2 text-[11px] text-ink-soft">{m("meaningSource", { source: w.meaningSource })}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                {data.vocabLists.map((l) => (
                  <button
                    key={l.id}
                    onClick={() => toggleList(w, l.id)}
                    aria-pressed={w.lists.includes(l.id)}
                    className={cx("rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition", w.lists.includes(l.id) ? "border-accent bg-accent-soft text-accent" : "border-line text-ink-soft hover:border-accent")}
                  >
                    {w.lists.includes(l.id) ? "✓ " : "+ "}
                    {l.name}
                  </button>
                ))}
                <span className="flex-1" />
                {w.srs && <span className="text-[11px] text-ink-soft">{m("nextReview", { interval: formatInterval(Math.max(1, w.srs.interval), prefs.uiLang) })}</span>}
                <Button size="sm" variant="ghost" onClick={() => setConfirm(w)} aria-label={m("deleteWordAria", { meaning: w.meaning })}>
                  <Icon.X className="h-3.5 w-3.5" />
                </Button>
              </div>
            </Card>
          ))}
        </ul>
      )}
      <Dialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={m("deleteWordTitle")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(null)}>
              {m("cancel")}
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                if (confirm) await remove("vocab", confirm.id).then(() => toast(m("wordDeleted"))).catch(() => {});
                setConfirm(null);
              }}
            >
              {m("delete")}
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-soft">{m("deleteWordBody")}</p>
      </Dialog>
    </div>
  );
}

function FlashcardsTab() {
  const { data, reviewVocab, logSession, prefs } = useUserData();
  const t = useT();
  const m = useMessages(vocabularyMessages);
  const [deck, setDeck] = useState<string[] | null>(null);
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(false);
  const [results, setResults] = useState<Rating[]>([]);
  const started = useRef(0);
  const due = data.vocab.filter((w) => isDue(w.srs));

  const start = (ids: string[]) => {
    const rnd = mulberry32(Date.now() % 100000);
    const shuffled = [...ids].sort(() => rnd() - 0.5);
    setDeck(shuffled);
    setI(0);
    setShown(false);
    setResults([]);
    started.current = Date.now();
  };

  const finish = (all: Rating[]) => {
    logSession({ type: "vocab", surah: null, from: null, to: null, ayahs: 0, minutes: minutesSince(started.current), mode: `flashcards:${all.length}` }).catch(() => {});
  };

  if (!deck) {
    return (
      <Card className="text-center">
        <p className="font-display text-2xl text-ink">{due.length ? m.tn("cardsDue", due.length) : m("nothingDue")}</p>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-soft">{m("flashIntro")}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {due.length > 0 && <Button onClick={() => start(due.map((w) => w.id))}>{m("reviewDue")}</Button>}
          <Button variant={due.length ? "secondary" : "primary"} onClick={() => start(data.vocab.map((w) => w.id))}>
            {m("practiseAll", { n: data.vocab.length })}
          </Button>
        </div>
      </Card>
    );
  }

  if (i >= deck.length) {
    const good = results.filter((r) => r === "good" || r === "easy").length;
    return (
      <Card className="text-center">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-accent">{m("roundComplete")}</p>
        <p className="mt-2 font-display text-3xl text-ink">
          {m("recalledWell", { good, total: results.length })}
        </p>
        <p className="mt-2 text-sm text-ink-soft">{m("rescheduled")}</p>
        <div className="mt-5 flex justify-center gap-2">
          <Button onClick={() => setDeck(null)}>{m("done")}</Button>
        </div>
      </Card>
    );
  }

  const w = data.vocab.find((x) => x.id === deck[i]);
  if (!w)
    return (
      <Notice title={m("wordWasDeleted")}>
        <Button size="sm" className="mt-2" onClick={() => setI(i + 1)}>
          {m("skip")}
        </Button>
      </Notice>
    );
  const preview = previewIntervals(w.srs);
  const rate = async (r: Rating) => {
    await reviewVocab(w.id, r).catch(() => {});
    const next = [...results, r];
    setResults(next);
    setShown(false);
    if (i + 1 >= deck.length) finish(next);
    setI(i + 1);
  };

  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-3 flex items-center justify-between text-xs text-ink-soft">
        <span>
          {m("cardOf", { i: i + 1, n: deck.length })}
        </span>
        <button className="hover:text-ink hover:underline" onClick={() => setDeck(null)}>
          {m("endRound")}
        </button>
      </div>
      <ProgressBar value={i} max={deck.length} label={m("flashProgress")} className="mb-4" />
      <Card className="relative overflow-hidden text-center">
        <div className="pattern-girih pointer-events-none absolute inset-0 opacity-[0.12]" aria-hidden />
        <p className="quran relative py-6 text-[56px] leading-[1.6] text-ink" lang="ar">
          {w.arabic}
        </p>
        {shown ? (
          <div className="toast-in relative" aria-live="polite">
            <p className="text-xl font-semibold text-ink">{w.meaning}</p>
            <p className="mt-1 italic text-ink-soft">{w.transliteration}</p>
            <p className="mt-2 text-[11px] text-ink-soft">
              {w.meaningSource} ·{" "}
              <Link href={`/understand?key=${w.ayahKey}`} className="text-accent hover:underline">
                {m("fromAyah", { key: w.ayahKey })}
              </Link>
            </p>
          </div>
        ) : (
          <Button className="relative" onClick={() => setShown(true)}>
            <Icon.Eye className="h-4 w-4" /> {m("revealMeaning")}
          </Button>
        )}
      </Card>
      {shown && (
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label={m("rateRecall")}>
          {RATINGS.map((r) => (
            <Button key={r} variant={r === "good" ? "primary" : "secondary"} className="h-auto flex-col !gap-0 py-2" onClick={() => rate(r)}>
              <span>{t(`rating.${r}`)}</span>
              <span className="text-[11px] font-normal opacity-70">{formatInterval(preview[r], prefs.uiLang)}</span>
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}

interface QuizQ {
  wordId: string;
  options: string[];
}

function buildQuiz(words: VocabWord[], n: number, seed: number): QuizQ[] {
  const rnd = mulberry32(seed);
  const pool = [...words].sort(() => rnd() - 0.5).slice(0, n);
  return pool.map((w) => {
    const others = Array.from(new Set(words.filter((x) => x.id !== w.id && x.meaning !== w.meaning).map((x) => x.meaning)))
      .sort(() => rnd() - 0.5)
      .slice(0, 3);
    const options = [...others];
    options.splice(Math.floor(rnd() * (options.length + 1)), 0, w.meaning);
    return { wordId: w.id, options };
  });
}

function QuizTab() {
  const { data, logSession } = useUserData();
  const m = useMessages(vocabularyMessages);
  const [quiz, setQuiz] = useState<QuizQ[] | null>(null);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const started = useRef(0);
  const distinctMeanings = new Set(data.vocab.map((w) => w.meaning)).size;

  if (distinctMeanings < 4)
    return (
      <Notice title={m("quizNeedTitle")}>
        {m("quizNeedBody", { n: distinctMeanings })}{" "}
        <Link href="/understand" className="font-semibold text-accent underline">
          {m("quizNeedLink")}
        </Link>
      </Notice>
    );

  const start = () => {
    setQuiz(buildQuiz(data.vocab, Math.min(10, data.vocab.length), Date.now() % 100000));
    setI(0);
    setPicked(null);
    setScore(0);
    started.current = Date.now();
  };

  if (!quiz)
    return (
      <Card className="text-center">
        <p className="font-display text-2xl text-ink">{m("quizTitle")}</p>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-soft">{m("quizIntro")}</p>
        <Button className="mt-5" onClick={start}>
          {m("startQuiz", { n: Math.min(10, data.vocab.length) })}
        </Button>
      </Card>
    );

  if (i >= quiz.length)
    return (
      <Card className="text-center">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-accent">{m("quizComplete")}</p>
        <p className="mt-2 font-display text-4xl text-ink">
          {score} / {quiz.length}
        </p>
        <p className="mt-2 text-sm text-ink-soft">{m("quizMissed")}</p>
        <div className="mt-5 flex justify-center gap-2">
          <Button onClick={start}>{m("tryAgain")}</Button>
          <Button variant="secondary" onClick={() => setQuiz(null)}>
            {m("done")}
          </Button>
        </div>
      </Card>
    );

  const q = quiz[i];
  const w = data.vocab.find((x) => x.id === q.wordId)!;
  const next = () => {
    if (i + 1 >= quiz.length) {
      logSession({ type: "vocab", surah: null, from: null, to: null, ayahs: 0, minutes: minutesSince(started.current), mode: "quiz" }).catch(() => {});
    }
    setPicked(null);
    setI(i + 1);
  };

  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-3 flex justify-between text-xs text-ink-soft">
        <span>
          {m("questionOf", { i: i + 1, n: quiz.length })}
        </span>
        <span>{m("score", { n: score })}</span>
      </div>
      <Card className="text-center">
        <p className="quran py-4 text-[52px] leading-[1.6] text-ink" lang="ar">
          {w.arabic}
        </p>
        <p className="text-sm text-ink-soft">{m("whatMeaning")}</p>
      </Card>
      <ul className="mt-4 grid gap-2" role="list">
        {q.options.map((o) => {
          const correct = o === w.meaning;
          const state = picked == null ? "" : correct ? "border-emerald-600 bg-emerald-600/10" : picked === o ? "border-danger bg-danger/10" : "opacity-60";
          return (
            <li key={o}>
              <button
                disabled={picked != null}
                onClick={() => {
                  setPicked(o);
                  if (correct) setScore((s) => s + 1);
                }}
                className={cx("w-full rounded-xl border border-line bg-surface px-4 py-3 text-start text-[15px] text-ink transition hover:border-accent", state)}
              >
                {o}
                {picked != null && correct && <Icon.Check className="ms-2 inline h-4 w-4 text-emerald-600" />}
              </button>
            </li>
          );
        })}
      </ul>
      {picked != null && (
        <div className="mt-4 flex items-center justify-between gap-3" aria-live="polite">
          <p className="text-sm text-ink-soft">
            {picked === w.meaning ? m("correct") : m("savedMeaningIs", { meaning: w.meaning })}{" "}
            <Link href={`/understand?key=${w.ayahKey}`} className="text-accent hover:underline">
              {m("seeIn", { key: w.ayahKey })}
            </Link>
          </p>
          <Button onClick={next}>{i + 1 >= quiz.length ? m("seeResults") : m("next")}</Button>
        </div>
      )}
    </div>
  );
}

function ListsTab() {
  const { data, put, remove } = useUserData();
  const toast = useToast();
  const m = useMessages(vocabularyMessages);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);

  const create = async () => {
    const n = name.trim();
    if (!n) return;
    if (data.vocabLists.some((l) => l.name.toLowerCase() === n.toLowerCase())) {
      toast(m("listExists"), "error");
      return;
    }
    await put("vocabLists", { id: uid(), name: n.slice(0, 60), createdAt: new Date().toISOString() }).catch(() => {});
    setName("");
  };

  const deleteList = async (id: string) => {
    for (const w of data.vocab.filter((x) => x.lists.includes(id))) await put("vocab", { ...w, lists: w.lists.filter((l) => l !== id) }).catch(() => {});
    await remove("vocabLists", id).catch(() => {});
    toast(m("listDeleted"));
  };

  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_300px]">
      <Card>
        <SectionTitle title={m("yourLists")} />
        {data.vocabLists.length === 0 ? (
          <p className="text-sm text-ink-soft">{m("listsEmpty")}</p>
        ) : (
          <ul className="divide-y divide-line">
            {data.vocabLists.map((l) => {
              const count = data.vocab.filter((w) => w.lists.includes(l.id)).length;
              return (
                <li key={l.id} className="flex items-center gap-3 py-3">
                  {editing?.id === l.id ? (
                    <form
                      className="flex flex-1 gap-2"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (editing.name.trim()) await put("vocabLists", { ...l, name: editing.name.trim().slice(0, 60) }).catch(() => {});
                        setEditing(null);
                      }}
                    >
                      <Input aria-label={m("listName")} value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} autoFocus />
                      <Button type="submit" size="sm">
                        {m("save")}
                      </Button>
                    </form>
                  ) : (
                    <>
                      <div className="flex-1">
                        <p className="font-semibold text-ink">{l.name}</p>
                        <p className="text-xs text-ink-soft">
                          {m.tn("wordCount", count)}
                        </p>
                      </div>
                      <Button size="sm" variant="ghost" onClick={() => setEditing({ id: l.id, name: l.name })}>
                        {m("rename")}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setConfirm(l.id)}>
                        {m("delete")}
                      </Button>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <Card>
        <SectionTitle title={m("newList")} />
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            create();
          }}
        >
          <label className="text-sm">
            <span className="mb-1.5 block font-semibold text-ink">{m("listName")}</span>
            <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder={m("listPlaceholder")} />
          </label>
          <Button type="submit" disabled={!name.trim()}>
            <Icon.Plus className="h-4 w-4" /> {m("createList")}
          </Button>
        </form>
        <p className="mt-3 text-xs text-ink-soft">{m("addFromWords")}</p>
      </Card>
      <Dialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={m("deleteListTitle")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(null)}>
              {m("cancel")}
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                if (confirm) await deleteList(confirm);
                setConfirm(null);
              }}
            >
              {m("deleteList")}
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-soft">{m("deleteListBody")}</p>
      </Dialog>
    </div>
  );
}
