"use client";
import { Checkbox } from "@/components/controls";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useUserData } from "@/lib/data/UserDataProvider";
import { useSurahList } from "@/lib/quran/hooks";
import { uid, type JournalEntry } from "@/lib/data/types";
import { formatDate } from "@/lib/dates";
import { Badge, Button, Card, Dialog, EmptyState, Field, Input, Notice, PageHeader, Select, Textarea, cx } from "@/components/ui";
import { Icon } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { useMessages } from "@/lib/useMessages";
import { journalMessages } from "@/messages/journal";

type SaveState = "idle" | "saving" | "saved" | "error";

const blankDraft = (): JournalEntry => {
  const now = new Date().toISOString();
  return { id: uid(), title: "", body: "", ayahKey: null, surah: null, vocabIds: [], sessionIds: [], createdAt: now, updatedAt: now };
};

export function Journal() {
  const params = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const t = useMessages(journalMessages);
  const { data, prefs, put, remove, logSession } = useUserData();
  const { data: surahs } = useSurahList();

  const [q, setQ] = useState("");
  const [surahFilter, setSurahFilter] = useState<number | "all">("all");
  const [draft, setDraft] = useState<JournalEntry | null>(null);
  const [persisted, setPersisted] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Open from query params (?new=1 or ?entry=id), adjusting state during render when they change.
  const entryParam = params.get("entry");
  const newParam = params.get("new");
  const linked = entryParam ? (data.journal.find((j) => j.id === entryParam) ?? null) : null;
  const sig = `${entryParam}|${newParam}|${linked ? "found" : "missing"}`;
  const [handledSig, setHandledSig] = useState<string | null>(null);
  if (handledSig !== sig) {
    setHandledSig(sig);
    if (linked) {
      if (draft?.id !== linked.id) {
        setDraft(linked);
        setPersisted(true);
        setSaveState("saved");
      }
    } else if (newParam && !entryParam && (!draft || persisted)) {
      setDraft(blankDraft());
      setPersisted(false);
      setSaveState("idle");
    }
  }

  const persist = useCallback(
    async (entry: JournalEntry, isNew: boolean) => {
      setSaveState("saving");
      try {
        await put("journal", entry);
        setSaveState("saved");
        if (isNew) logSession({ type: "journal", surah: entry.surah, from: null, to: null, ayahs: 0, minutes: 1, mode: null }).catch(() => {});
      } catch {
        setSaveState("error");
      }
    },
    [put, logSession],
  );

  const edit = (patch: Partial<JournalEntry>) => {
    if (!draft) return;
    const next = { ...draft, ...patch, updatedAt: new Date().toISOString() };
    setDraft(next);
    const hasContent = next.title.trim() || next.body.trim();
    if (!hasContent && !persisted) return;
    setSaveState("saving");
    if (timer.current) clearTimeout(timer.current);
    const isNew = !persisted;
    if (isNew) setPersisted(true);
    timer.current = setTimeout(() => persist(next, isNew), 800);
  };

  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const open = (e: JournalEntry) => {
    if (timer.current) {
      clearTimeout(timer.current);
      if (draft && persisted) persist(draft, false);
    }
    setDraft(e);
    setPersisted(true);
    setSaveState("saved");
    router.replace(`/journal?entry=${e.id}`, { scroll: false });
  };

  const newEntry = () => {
    if (timer.current && draft && persisted) {
      clearTimeout(timer.current);
      persist(draft, false);
    }
    setDraft(blankDraft());
    setPersisted(false);
    setSaveState("idle");
    router.replace("/journal?new=1", { scroll: false });
  };

  const close = () => {
    if (timer.current && draft && persisted) {
      clearTimeout(timer.current);
      persist(draft, false);
    }
    setDraft(null);
    router.replace("/journal", { scroll: false });
  };

  const doDelete = async () => {
    if (!draft) return;
    if (timer.current) clearTimeout(timer.current);
    if (persisted) await remove("journal", draft.id).catch(() => {});
    toast(t("entryDeleted"));
    setConfirmDelete(false);
    setDraft(null);
    router.replace("/journal", { scroll: false });
  };

  const entries = useMemo(() => {
    const lq = q.trim().toLowerCase();
    return data.journal
      .filter((j) => (surahFilter === "all" ? true : j.surah === surahFilter))
      .filter((j) => !lq || j.title.toLowerCase().includes(lq) || j.body.toLowerCase().includes(lq))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [data.journal, q, surahFilter]);

  const groups = useMemo(() => {
    const m = new Map<string, JournalEntry[]>();
    for (const e of entries) {
      const label = formatDate(e.createdAt, prefs.uiLang, { month: "long", year: "numeric" });
      m.set(label, [...(m.get(label) ?? []), e]);
    }
    return [...m.entries()];
  }, [entries, prefs.uiLang]);

  const surahsInJournal = useMemo(() => [...new Set(data.journal.map((j) => j.surah).filter((s): s is number => s != null))].sort((a, b) => a - b), [data.journal]);
  const surahName = (n: number) => surahs?.find((s) => s.number === n)?.transliteration ?? t("surahN", { n });
  const recentSessions = useMemo(() => [...data.sessions].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 20), [data.sessions]);

  const ayahParts = draft?.ayahKey?.split(":").map(Number) ?? null;
  const setAyah = (surah: number | null, ayah: number | null) => {
    if (!surah) return edit({ surah: null, ayahKey: null });
    const max = surahs?.find((s) => s.number === surah)?.ayahCount ?? 1;
    const a = Math.min(Math.max(1, ayah ?? 1), max);
    edit({ surah, ayahKey: `${surah}:${a}` });
  };

  const saveLabel = { idle: t("saveIdle"), saving: t("saving"), saved: t("saved"), error: t("saveError") }[saveState];

  return (
    <div>
      <PageHeader
        eyebrow={t("eyebrow")}
        title={t("title")}
        description={t("description")}
        actions={
          <Button onClick={newEntry}>
            <Icon.Plus className="h-4 w-4" /> {t("newEntry")}
          </Button>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
        {/* List */}
        <div className={cx("min-w-0", draft && "hidden lg:block")}>
          <div className="mb-4 flex flex-col gap-2">
            <label className="relative">
              <span className="sr-only">{t("searchEntries")}</span>
              <Icon.Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
              <Input className="ps-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("searchPlaceholder")} />
            </label>
            <label>
              <span className="sr-only">{t("filterSurah")}</span>
              <Select value={surahFilter} onChange={(e) => setSurahFilter(e.target.value === "all" ? "all" : Number(e.target.value))}>
                <option value="all">{t("allSurahs")}</option>
                {surahsInJournal.map((s) => (
                  <option key={s} value={s}>
                    {s}. {surahName(s)}
                  </option>
                ))}
              </Select>
            </label>
          </div>
          {data.journal.length === 0 ? (
            <EmptyState title={t("emptyTitle")} action={<Button onClick={newEntry}>{t("emptyAction")}</Button>}>
              {t("emptyBody")}
            </EmptyState>
          ) : entries.length === 0 ? (
            <p className="text-sm text-ink-soft">{t("noMatch")}</p>
          ) : (
            <div className="space-y-5">
              {groups.map(([month, list]) => (
                <section key={month} aria-label={month}>
                  <h2 className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-accent">{month}</h2>
                  <ul className="space-y-2">
                    {list.map((e) => (
                      <li key={e.id}>
                        <button
                          onClick={() => open(e)}
                          aria-current={draft?.id === e.id ? "true" : undefined}
                          className={cx("w-full rounded-xl border px-4 py-3 text-start transition", draft?.id === e.id ? "border-accent bg-accent-soft/30" : "border-line bg-surface hover:border-accent/60")}
                        >
                          <span className="flex items-center justify-between gap-2">
                            <span className="truncate font-semibold text-ink">{e.title || t("untitled")}</span>
                            <span className="shrink-0 text-[11px] text-ink-soft">{formatDate(e.createdAt, prefs.uiLang, { day: "numeric", month: "short" })}</span>
                          </span>
                          <span className="mt-0.5 line-clamp-2 text-sm text-ink-soft">{e.body || t("noText")}</span>
                          {e.ayahKey && (
                            <span className="mt-1.5 inline-block">
                              <Badge tone="gold">{e.ayahKey}</Badge>
                            </span>
                          )}
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>

        {/* Editor */}
        <div className="min-w-0">
          {!draft ? (
            <Card className="hidden lg:block">
              <EmptyState title={t("selectTitle")} action={<Button onClick={newEntry}>{t("newEntry")}</Button>}>
                {t("selectBody")}
              </EmptyState>
            </Card>
          ) : (
            <Card aria-label={t("editorLabel")}>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <button onClick={close} className="inline-flex items-center gap-1 text-sm text-ink-soft hover:text-ink">
                  <Icon.ChevronLeft className="h-4 w-4" /> {t("allEntries")}
                </button>
                <p className={cx("text-xs", saveState === "error" ? "font-semibold text-danger" : "text-ink-soft")} role="status" aria-live="polite">
                  {saveState === "saved" && <Icon.Check className="me-1 inline h-3.5 w-3.5 text-accent" />}
                  {saveLabel}
                </p>
              </div>
              <label className="block">
                <span className="sr-only">{t("titleLabel")}</span>
                <input
                  value={draft.title}
                  onChange={(e) => edit({ title: e.target.value.slice(0, 140) })}
                  placeholder={t("titleLabel")}
                  className="w-full bg-transparent font-display text-2xl text-ink placeholder:text-ink-soft/50 focus:outline-none"
                />
              </label>
              <p className="mt-1 text-xs text-ink-soft">{t("started", { date: formatDate(draft.createdAt, prefs.uiLang, { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }) })}</p>
              <label className="mt-4 block">
                <span className="sr-only">{t("bodyLabel")}</span>
                <Textarea rows={12} value={draft.body} onChange={(e) => edit({ body: e.target.value.slice(0, 20000) })} placeholder={t("bodyPlaceholder")} className="min-h-[260px] text-[15px]" />
              </label>

              <div className="mt-6 grid gap-5 border-t border-line pt-5 md:grid-cols-2">
                <div>
                  <p className="mb-2 text-[13px] font-semibold text-ink">{t("linkedAyah")}</p>
                  <div className="grid grid-cols-[1fr_90px] gap-2">
                    <Select aria-label={t("surah")} value={ayahParts?.[0] ?? ""} onChange={(e) => setAyah(e.target.value ? Number(e.target.value) : null, 1)}>
                      <option value="">{t("none")}</option>
                      {(surahs ?? []).map((s) => (
                        <option key={s.number} value={s.number}>
                          {s.number}. {s.transliteration}
                        </option>
                      ))}
                    </Select>
                    <Input aria-label={t("ayahNumber")} type="number" min={1} disabled={!ayahParts} value={ayahParts?.[1] ?? ""} onChange={(e) => ayahParts && setAyah(ayahParts[0], Number(e.target.value))} />
                  </div>
                  {draft.ayahKey && (
                    <Link href={`/understand?key=${draft.ayahKey}`} className="mt-2 inline-block text-xs font-semibold text-accent hover:underline">
                      {t("studyAyah", { key: draft.ayahKey })}
                    </Link>
                  )}
                </div>
                <div>
                  <Field label={t("linkedVocab")} hint={data.vocab.length ? undefined : t("linkedVocabHint")}>
                    {data.vocab.length > 0 && (
                      <div className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-line p-2">
                        {data.vocab.map((w) => (
                          <Checkbox key={w.id} className="flex w-full rounded px-1 py-0.5 hover:bg-surface-2" checked={draft.vocabIds.includes(w.id)} onChange={(on) => edit({ vocabIds: on ? [...draft.vocabIds, w.id] : draft.vocabIds.filter((x) => x !== w.id) })}>
                            <span className="flex items-center gap-2"><span className="arabic text-base" lang="ar">
                              {w.arabic}
                            </span>
                            <span className="truncate text-ink-soft">{w.meaning}</span></span>
                          </Checkbox>
                        ))}
                      </div>
                    )}
                  </Field>
                </div>
                <div className="md:col-span-2">
                  <Field label={t("linkedSessions")} hint={recentSessions.length ? t("recentSessionsHint") : t("noSessionsHint")}>
                    {recentSessions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {recentSessions.map((s) => {
                          const on = draft.sessionIds.includes(s.id);
                          return (
                            <button
                              key={s.id}
                              type="button"
                              aria-pressed={on}
                              onClick={() => edit({ sessionIds: on ? draft.sessionIds.filter((x) => x !== s.id) : [...draft.sessionIds, s.id] })}
                              className={cx("rounded-full border px-2.5 py-1 text-[11px] font-semibold transition", on ? "border-accent bg-accent-soft text-accent" : "border-line text-ink-soft hover:border-accent")}
                            >
                              {on ? "✓ " : ""}
                              {t(`type.${s.type}`)}
                              {s.surah ? ` · ${s.surah}:${s.from}${s.to && s.to !== s.from ? `–${s.to}` : ""}` : ""} · {formatDate(s.at, prefs.uiLang, { day: "numeric", month: "short" })}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </Field>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                <p className="text-xs text-ink-soft">{t("privateNote")}</p>
                <Button variant="danger" size="sm" onClick={() => setConfirmDelete(true)} disabled={!persisted}>
                  {t("deleteEntry")}
                </Button>
              </div>
            </Card>
          )}
          {saveState === "error" && (
            <div className="mt-3">
              <Notice tone="error" title={t("errorTitle")}>
                {t("errorBody")}
              </Notice>
            </div>
          )}
        </div>
      </div>

      <Dialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={t("deleteTitle")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
              {t("cancel")}
            </Button>
            <Button variant="danger" onClick={doDelete}>
              {t("deletePermanently")}
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-soft">{t("cannotUndo")}</p>
      </Dialog>
    </div>
  );
}
