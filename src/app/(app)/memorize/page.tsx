"use client";
import { RecitationRecorder } from "@/components/recording/RecitationRecorder";
import { Select as CSelect, Switch, useSlidingIndicator } from "@/components/controls";
import { MarkingToggle, useMistakeMarks } from "@/components/memorize/MarkableAyah";
import { mistakeId } from "@/lib/mistakes";
import Link from "next/link";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useUserData } from "@/lib/data/UserDataProvider";
import { useSurah, useSurahList } from "@/lib/quran/hooks";
import { useAyahAudio } from "@/lib/quran/useAyahAudio";
import { translationInfo } from "@/lib/quran/sources";
import { passageId, type MemoStatus, type PracticeMode } from "@/lib/data/types";
import { useT } from "@/lib/i18n";
import { formatDate } from "@/lib/dates";
import { PassagePicker, type Range } from "@/components/quran/PassagePicker";
import { AyahByAyah, HideRecall, MissingWords, ReadRepeat, Sequential, type ModeProps } from "@/components/memorize/modes";
import { Badge, Button, Card, LinkButton, Notice, PageHeader, SectionTitle, Spinner, cx, AyahSkeleton } from "@/components/ui";
import { Icon } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { useMessages } from "@/lib/useMessages";
import { memorizeMsgs } from "@/messages/memorize";
import { toolMsgs } from "@/messages/tools";

type MemoKey = keyof (typeof memorizeMsgs)["en"];
const MODES: { id: PracticeMode; label: MemoKey; desc: MemoKey }[] = [
  { id: "read", label: "modeRead", desc: "modeReadDesc" },
  { id: "hide", label: "modeHide", desc: "modeHideDesc" },
  { id: "ayah", label: "modeAyah", desc: "modeAyahDesc" },
  { id: "missing", label: "modeMissing", desc: "modeMissingDesc" },
  { id: "sequential", label: "modeSequential", desc: "modeSequentialDesc" },
];
const STATUSES: MemoStatus[] = ["difficult", "learning", "familiar", "mastered"];
const isMode = (m: string | null): m is PracticeMode => !!m && MODES.some((x) => x.id === m);

function Studio() {
  const params = useSearchParams();
  const router = useRouter();
  const t = useT();
  const m = useMessages(memorizeMsgs);
  const tool = useMessages(toolMsgs);
  const toast = useToast();
  const { prefs, data, savePractice, savePosition, updatePrefs, recordMistake } = useUserData();
  const marks = useMistakeMarks("practice");
  const [marking, setMarking] = useState(false);
  const { data: surahs } = useSurahList();

  // Resolve the passage: URL → most recent unfinished passage → focus surah → Al-Fatiha.
  const initial = useMemo<Range>(() => {
    const s = Number(params.get("surah"));
    if (s >= 1 && s <= 114) {
      const from = Math.max(1, Number(params.get("from")) || 1);
      return { surah: s, from, to: Math.max(from, Number(params.get("to")) || from) };
    }
    const recent = [...data.passages].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).find((p) => p.status !== "mastered");
    if (recent) return { surah: recent.surah, from: recent.from, to: recent.to };
    if (prefs.focusSurah) return { surah: prefs.focusSurah, from: 1, to: 3 };
    return { surah: 1, from: 1, to: 7 };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const [draft, setDraft] = useState<Range>(initial);
  const [range, setRange] = useState<Range>(initial);
  if (range.surah !== initial.surah || range.from !== initial.from || range.to !== initial.to) {
    // URL changed (e.g. from the dashboard) — follow it.
    setRange(initial);
    setDraft(initial);
  }
  const urlMode = params.get("mode");
  const existing = data.passages.find((p) => p.id === passageId(range.surah, range.from, range.to));
  const [mode, setMode] = useState<PracticeMode>(isMode(urlMode) ? urlMode : existing?.lastMode ?? (prefs.style === "recall" ? "hide" : "read"));
  const [showTranslation, setShowTranslation] = useState(true);
  const { container: tabsRef, indicator: tabPill } = useSlidingIndicator<HTMLDivElement, HTMLSpanElement>('[aria-selected="true"]', mode);
  useEffect(() => {
    tabsRef.current?.querySelector("[aria-selected=true]")?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [mode, tabsRef]);

  const { data: surah, error, loading } = useSurah(range.surah, prefs.translation);
  const ayahs = useMemo(() => {
    if (!surah) return [];
    const to = Math.min(range.to, surah.ayahCount);
    return surah.ayahs.slice(range.from - 1, to);
  }, [surah, range]);

  const [index, setIndexRaw] = useState(0);
  const [results, setResults] = useState<Record<number, boolean>>({});
  const startedAt = useRef(0);
  const [savedState, setSavedState] = useState<null | { due: string | null }>(null);
  const [status, setStatus] = useState<MemoStatus | null>(null);
  const [confidence, setConfidence] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  // Resume where the learner stopped.
  const key = `${range.surah}:${range.from}-${range.to}`;
  const [loadedKey, setLoadedKey] = useState("");
  if (ayahs.length && loadedKey !== key) {
    setLoadedKey(key);
    const resumeAt = existing ? Math.min(Math.max(0, existing.resumeAyah - range.from), ayahs.length - 1) : 0;
    setIndexRaw(resumeAt);
    setResults({});
    setSavedState(null);
    setStatus(null);
    setConfidence(existing?.confidence ?? null);
  }
  // The session clock restarts whenever a new passage is loaded.
  useEffect(() => {
    startedAt.current = Date.now();
  }, [key]);

  const setIndex = (i: number) => {
    setIndexRaw(i);
    if (ayahs[i]) savePosition(range.surah, range.from, range.to, ayahs[i].n, mode);
  };

  const items = useMemo(() => ayahs.map((a) => ({ g: a.g, n: a.n })), [ayahs]);
  const audio = useAyahAudio(items, { reciter: prefs.reciter, repeat: prefs.audioRepeat, autoAdvance: mode === "read" && prefs.autoAdvanceAudio });
  const onPlay = (i: number) => (audio.index === i && audio.playing ? audio.toggle() : audio.play(i));

  const attempted = Object.keys(results).length;
  const recalled = Object.values(results).filter(Boolean).length;
  const suggested: MemoStatus | null = attempted === 0 ? null : recalled / attempted >= 0.95 && attempted === ayahs.length ? "familiar" : recalled / attempted >= 0.6 ? "learning" : "difficult";
  const chosenStatus = status ?? suggested ?? existing?.status ?? "learning";

  const save = async () => {
    if (!ayahs.length) return;
    setSaving(true);
    try {
      const minutes = Math.max(1, Math.round((Date.now() - startedAt.current) / 60000));
      const p = await savePractice({ surah: range.surah, from: range.from, to: ayahs[ayahs.length - 1].n, mode, minutes, status: chosenStatus, confidence, resumeAyah: ayahs[index]?.n ?? range.from });
      setSavedState({ due: p.srs?.due ?? null });
      toast(t("memo.saved"), "success");
    } catch {
      /* toast already shown by the data layer */
    } finally {
      setSaving(false);
    }
  };

  const applyRange = () => {
    router.replace(`/memorize?surah=${draft.surah}&from=${draft.from}&to=${draft.to}&mode=${mode}`, { scroll: false });
  };

  const modeProps: ModeProps = {
    ayahs,
    index: Math.min(index, Math.max(0, ayahs.length - 1)),
    setIndex,
    translation: prefs.translation,
    showTranslation,
    arabicSize: prefs.arabicSize,
    playing: audio.playing ? audio.index : null,
    onPlay,
    onResult: (n, ok) => {
      setResults((r) => ({ ...r, [n]: ok }));
      // "Needed help" marks the ayah as difficult; changing it back to "recalled" undoes that.
      const marked = marks.isMarked(mistakeId(range.surah, n, null));
      if (!ok !== marked) marks.toggle({ kind: "ayah", surah: range.surah, ayah: n });
    },
    results,
    surah: range.surah,
    marks,
    marking,
    onWordMistake: (n, wordIndex, word) => recordMistake({ kind: "word", surah: range.surah, ayah: n, wordIndex, word, source: "missing" }).catch(() => {}),
  };
  const surahName = surahs?.find((s) => s.number === range.surah)?.transliteration ?? surah?.transliteration ?? m("surahN", { n: range.surah });

  return (
    <>
      <PageHeader
        eyebrow={t("nav.memorize")}
        title={m("title")}
        description={m("desc")}
        actions={
          <LinkButton href="/connect" variant="secondary" size="sm">
            <Icon.Link className="h-4 w-4" /> {tool("cxTitle")}
          </LinkButton>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-5">
          {/* Mode tabs */}
          <div ref={tabsRef} role="tablist" aria-label={m("practiceMode")} className="relative flex gap-1 overflow-x-auto rounded-2xl border border-line bg-surface p-1.5">
            <span ref={tabPill} className="seg-pill pointer-events-none absolute left-0 top-0 rounded-xl bg-primary shadow-[0_8px_24px_-10px_rgb(var(--glow-rgb)/0.7)]" aria-hidden />
            {MODES.map((mo, i) => (
              <button
                key={mo.id}
                role="tab"
                aria-selected={mode === mo.id}
                onClick={() => setMode(mo.id)}
                className={cx("relative z-[1] shrink-0 rounded-xl px-3.5 py-2 text-start transition-colors duration-300", mode === mo.id ? "text-on-primary" : "text-ink-soft hover:text-ink")}
              >
                <span className="block text-[11px] font-bold opacity-70">{i + 1}</span>
                <span className="block text-sm font-semibold">{m(mo.label)}</span>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink-soft">{m(MODES.find((x) => x.id === mode)?.desc ?? "modeReadDesc")}</p>
            <Switch checked={showTranslation} onChange={setShowTranslation} label={<span className="text-xs">{m("translationCues", { name: translationInfo(prefs.translation).name })}</span>} />
          </div>
          {mode !== "read" && mode !== "missing" && <MarkingToggle marking={marking} onToggle={() => setMarking((v) => !v)} count={marks.count} />}

          {error && <Notice tone="error" title={m("loadError")}>{error}</Notice>}
          {loading && <AyahSkeleton lines={3} label={m("loadingText")} />}
          {ayahs.length > 0 && (
            <div key={`${key}-${mode}`} className="animate-rise [animation-duration:0.5s]">
              {surah?.basmala && range.from === 1 && mode !== "missing" && (
                <p className="quran mb-4 text-center text-ink-soft" style={{ fontSize: prefs.arabicSize * 0.8 }} lang="ar">
                  {surah.basmala}
                </p>
              )}
              {mode === "read" && <ReadRepeat {...modeProps} />}
              {mode === "hide" && <HideRecall {...modeProps} />}
              {mode === "ayah" && <AyahByAyah {...modeProps} />}
              {mode === "missing" && <MissingWords {...modeProps} />}
              {mode === "sequential" && <Sequential {...modeProps} />}
            </div>
          )}
          {audio.error && <Notice tone="warn">{audio.error}</Notice>}
        </div>

        {/* Side panel */}
        <aside className="grid gap-5 md:grid-cols-2 xl:sticky xl:top-8 xl:block xl:space-y-5 xl:self-start" aria-label={m("sidePanel")}>
          <Card>
            <SectionTitle eyebrow={m("passage")} title={`${surahName} ${range.from}–${ayahs.length ? ayahs[ayahs.length - 1].n : range.to}`} />
            {existing && (
              <p className="mb-4 flex flex-wrap items-center gap-2 text-xs text-ink-soft">
                <Badge tone={existing.status === "mastered" ? "gold" : existing.status === "difficult" ? "red" : "neutral"}>{t(`status.${existing.status}`)}</Badge>
                {m("practised", { n: existing.practiceCount, a: existing.resumeAyah })}
              </p>
            )}
            <PassagePicker value={draft} onChange={setDraft} idPrefix="memo" maxSpan={30} />
            <Button variant="secondary" size="sm" className="mt-3 w-full" onClick={applyRange} disabled={draft.surah === range.surah && draft.from === range.from && draft.to === range.to}>
              {m("loadPassage")}
            </Button>
          </Card>

          <Card>
            <SectionTitle eyebrow={m("thisSession")} title={m("howDidItGo")} />
            <p className="mb-4 text-sm text-ink-soft">
              {attempted ? m.tn("recalledOf", attempted, { r: recalled }) : m("useHint", { yes: m("recalledIt"), no: m("neededHelp") })}
            </p>
            <p className="mb-2 text-xs font-semibold text-ink">{m("markAs")}</p>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={m("statusGroup")}>
              {STATUSES.map((s) => (
                <button key={s} role="radio" aria-checked={chosenStatus === s} onClick={() => setStatus(s)} className={cx("rounded-lg border px-2 py-2 text-sm font-semibold transition", chosenStatus === s ? "border-accent bg-accent-soft/50 text-ink" : "border-line text-ink-soft hover:border-line-strong")}>
                  {t(`status.${s}`)}
                  {suggested === s && status === null && <span className="block text-[10px] font-normal text-accent">{m("suggested")}</span>}
                </button>
              ))}
            </div>
            <p className="mb-2 mt-4 text-xs font-semibold text-ink">{m("confidence")}</p>
            <div className="flex gap-1" role="radiogroup" aria-label={m("confidenceGroup")}>
              {[1, 2, 3, 4, 5].map((c) => (
                <button key={c} role="radio" aria-checked={confidence === c} aria-label={m("ofFive", { n: c })} onClick={() => setConfidence(c)} className={cx("h-9 flex-1 rounded-lg border text-sm font-bold transition", confidence !== null && c <= confidence ? "border-accent bg-accent text-on-primary" : "border-line text-ink-soft")}>
                  {c}
                </button>
              ))}
            </div>
            <Button className="mt-5 w-full" onClick={save} disabled={saving || !ayahs.length}>
              {saving ? m("saving") : existing ? m("saveProgress") : m("saveAdd")}
            </Button>
            {savedState && (
              <div className="mt-4 rounded-lg bg-surface-2 p-3 text-sm" role="status">
                <p className="font-semibold text-ink">{m("saved")}</p>
                {savedState.due && <p className="text-ink-soft">{m("nextReview", { date: formatDate(savedState.due, t.lang, { weekday: "long", day: "numeric", month: "short" }) })}</p>}
                <div className="mt-2 flex gap-3 text-xs font-semibold">
                  <Link href="/revision" className="text-accent hover:underline">{m("revisionQueue")}</Link>
                  <Link href="/dashboard" className="text-accent hover:underline">{t("nav.dashboard")}</Link>
                </div>
              </div>
            )}
          </Card>

          <Card>
            <SectionTitle eyebrow={m("listen")} title={m("recitation")} />
            <div className="flex items-center gap-2">
              <Button size="sm" variant="secondary" onClick={() => (audio.index == null ? audio.play(index) : audio.toggle())}>
                {audio.playing ? <Icon.Pause className="h-3.5 w-3.5" /> : <Icon.Play className="h-3.5 w-3.5" />} {audio.playing ? m("pause") : m("playFromCurrent")}
              </Button>
              <CSelect size="sm" aria-label={m("repeatEach")} className="w-auto min-w-[110px]" value={prefs.audioRepeat} onChange={(e) => updatePrefs({ audioRepeat: Number(e.target.value) }).catch(() => {})}>
                {[1, 2, 3, 5, 7, 10].map((n) => (
                  <option key={n} value={n}>
                    {m("repeatN", { n })}
                  </option>
                ))}
              </CSelect>
            </div>
            <p className="mt-2 text-xs text-ink-soft">{audio.playing && audio.index != null ? m("playingAyah", { n: ayahs[audio.index]?.n ?? "", pass: audio.pass, total: prefs.audioRepeat }) : m("changeReciter")}</p>
            <LinkButton href={`/understand?key=${range.surah}:${ayahs[index]?.n ?? range.from}`} size="sm" variant="ghost" className="mt-3 px-0">
              <Icon.Lamp className="h-4 w-4" /> {m("studyMeaning")}
            </LinkButton>
          </Card>

          {ayahs.length > 0 && <RecitationRecorder surah={range.surah} from={ayahs[0].n} to={ayahs[ayahs.length - 1].n} ayahs={items} />}
        </aside>
      </div>
    </>
  );
}

export default function MemorizePage() {
  return (
    <Suspense fallback={<Spinner />}>
      <Studio />
    </Suspense>
  );
}
