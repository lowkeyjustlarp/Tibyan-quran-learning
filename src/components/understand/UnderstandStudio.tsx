"use client";
import { Switch } from "@/components/controls";
import { langInfo } from "@/lib/languages";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useUserData } from "@/lib/data/UserDataProvider";
import { useSurah, useSurahList } from "@/lib/quran/hooks";
import { TranslationNotes } from "@/components/quran/TranslationNotes";
import { TAFSIRS, TEXT_SOURCE, translationInfo, translationsFor } from "@/lib/quran/sources";
import { fetchTafsir, fetchWords, type TafsirResponse, type WordInfo, type WordsResponse } from "@/lib/quran/content";
import type { TranslationId } from "@/lib/quran/types";
import { newSrs } from "@/lib/srs";
import { uid, type JournalEntry, type VocabWord } from "@/lib/data/types";
import { formatDate } from "@/lib/dates";
import { Badge, Button, Card, Field, Input, LinkButton, Notice, PageHeader, SectionTitle, Select, SourceTag, Spinner, Textarea, cx } from "@/components/ui";
import { Icon } from "@/components/icons";
import { AyahNumber } from "@/components/quran/AyahNumber";
import { useToast } from "@/components/Toast";
import { useMessages } from "@/lib/useMessages";
import { understandMessages } from "@/messages/understand";

function parseKey(raw: string | null): { surah: number; ayah: number } {
  const m = raw?.match(/^(\d{1,3}):(\d{1,3})$/);
  if (!m) return { surah: 1, ayah: 1 };
  const surah = Math.min(114, Math.max(1, Number(m[1])));
  return { surah, ayah: Math.max(1, Number(m[2])) };
}

type Load<T> = { key: string; data: T | null; error: string | null };

export function UnderstandStudio() {
  const params = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const t = useMessages(understandMessages);
  const { prefs, data, put, toggleBookmark, logSession, updatePrefs } = useUserData();
  const { data: surahs } = useSurahList();
  const parsed = parseKey(params.get("key"));
  const [translation, setTranslation] = useState<TranslationId>(prefs.translation);
  const { data: surah, error: surahError, loading } = useSurah(parsed.surah, translation);
  const ayahCount = surah?.ayahCount ?? surahs?.find((s) => s.number === parsed.surah)?.ayahCount ?? null;
  const ayahNum = ayahCount ? Math.min(parsed.ayah, ayahCount) : parsed.ayah;
  const key = `${parsed.surah}:${ayahNum}`;
  const ayah = surah?.ayahs.find((a) => a.n === ayahNum) ?? null;

  const [showTranslit, setShowTranslit] = useState(prefs.showTransliteration);
  const [tafsirId, setTafsirId] = useState(langInfo(prefs.uiLang).tafsir);
  const [selectedPos, setSelectedPos] = useState<number | null>(null);
  const [words, setWords] = useState<Load<WordsResponse>>({ key: "", data: null, error: null });
  const [tafsir, setTafsir] = useState<Load<TafsirResponse>>({ key: "", data: null, error: null });
  const [reflection, setReflection] = useState("");
  const [savingReflection, setSavingReflection] = useState(false);

  const go = useCallback(
    (s: number, a: number) => {
      setSelectedPos(null);
      router.replace(`/understand?key=${s}:${a}`, { scroll: false });
    },
    [router],
  );

  // Word-by-word
  const wordLang = langInfo(prefs.uiLang).wordLang;
  useEffect(() => {
    let alive = true;
    const k = `${key}:${wordLang}`;
    fetchWords(key, wordLang)
      .then((d) => alive && setWords({ key: k, data: d, error: null }))
      .catch((e: Error) => alive && setWords({ key: k, data: null, error: e.message }));
    return () => {
      alive = false;
    };
  }, [key, wordLang]);
  const wordsReady = words.key === `${key}:${wordLang}`;

  // Tafsir
  useEffect(() => {
    let alive = true;
    const k = `${key}:${tafsirId}`;
    fetchTafsir(key, tafsirId)
      .then((d) => alive && setTafsir({ key: k, data: d, error: null }))
      .catch((e: Error) => alive && setTafsir({ key: k, data: null, error: e.message }));
    return () => {
      alive = false;
    };
  }, [key, tafsirId]);
  const tafsirReady = tafsir.key === `${key}:${tafsirId}`;

  // Log one study session per ayah visit after 20 seconds.
  const logged = useRef<string | null>(null);
  useEffect(() => {
    if (!ayah) return;
    const started = Date.now();
    const timer = setTimeout(() => {
      if (logged.current === key) return;
      logged.current = key;
      logSession({ type: "understand", surah: parsed.surah, from: ayahNum, to: ayahNum, ayahs: 1, minutes: Math.max(1, Math.ceil((Date.now() - started) / 60000)), mode: null }).catch(() => {});
    }, 20000);
    return () => clearTimeout(timer);
  }, [key, ayah, logSession, parsed.surah, ayahNum]);

  const bookmarked = data.bookmarks.some((b) => b.id === key);
  const ayahVocab = data.vocab.filter((w) => w.ayahKey === key).sort((a, b) => a.position - b.position);
  const ayahJournal = data.journal.filter((j) => j.ayahKey === key).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const selectedWord: WordInfo | null = wordsReady && words.data ? (words.data.words.find((w) => w.position === selectedPos) ?? null) : null;
  const savedAt = (pos: number) => ayahVocab.find((w) => w.position === pos);

  const saveWord = async (w: WordInfo) => {
    if (!words.data || savedAt(w.position)) return;
    if (!w.meaning) {
      toast(t("toastNoMeaning"), "error");
      return;
    }
    const item: VocabWord = {
      id: uid(),
      arabic: w.arabic,
      transliteration: w.transliteration ?? "",
      meaning: w.meaning,
      meaningSource: words.data.source.name,
      root: null,
      ayahKey: key,
      position: w.position,
      lists: [],
      srs: newSrs(),
      createdAt: new Date().toISOString(),
    };
    try {
      await put("vocab", item);
      toast(t("toastWordSaved"), "success");
    } catch {}
  };

  const saveReflection = async () => {
    if (!reflection.trim()) return;
    setSavingReflection(true);
    const now = new Date().toISOString();
    const entry: JournalEntry = { id: uid(), title: t("reflectionTitle", { key }), body: reflection.trim(), ayahKey: key, surah: parsed.surah, vocabIds: [], sessionIds: [], createdAt: now, updatedAt: now };
    try {
      await put("journal", entry);
      setReflection("");
      toast(t("toastReflectionSaved"), "success");
    } catch {
    } finally {
      setSavingReflection(false);
    }
  };

  const tInfo = translationInfo(translation);
  const surahMeta = surahs?.find((s) => s.number === parsed.surah);
  const tafsirInfo = TAFSIRS.find((tf) => tf.id === tafsirId)!;

  const sectionNav = [
    ["arabic", t("navArabic")],
    ["translation", t("navTranslation")],
    ["words", t("navWords")],
    ["tafsir", t("navTafsir")],
    ["context", t("navContext")],
    ["reflect", t("navReflection")],
  ];

  return (
    <div>
      <PageHeader
        eyebrow={t("eyebrow")}
        title={surahMeta ? <>{t("titleStudy", { name: surahMeta.transliteration })} <span className="text-accent">{key}</span></> : <>{t("titleStudy", { name: key })}</>}
        description={t("description")}
        actions={
          <>
            <Button variant="secondary" onClick={() => toggleBookmark(parsed.surah, ayahNum).then((on) => toast(on ? t("bookmarked") : t("bookmarkRemoved"))).catch(() => {})} aria-pressed={bookmarked}>
              {bookmarked ? <Icon.BookmarkFill className="h-4 w-4 text-accent" /> : <Icon.Bookmark className="h-4 w-4" />}
              {bookmarked ? t("bookmarked") : t("bookmark")}
            </Button>
            <LinkButton href={`/tutor?key=${key}`} variant="primary">
              <Icon.Chat className="h-4 w-4" /> {t("askTutor")}
            </LinkButton>
          </>
        }
      />

      {/* Ayah selector */}
      <Card className="mb-6 !p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[200px] flex-1">
            <Field label={t("surah")} htmlFor="u-surah">
              <Select id="u-surah" value={parsed.surah} onChange={(e) => go(Number(e.target.value), 1)} disabled={!surahs}>
                {(surahs ?? []).map((s) => (
                  <option key={s.number} value={s.number}>
                    {s.number}. {s.transliteration} — {s.translation}
                  </option>
                ))}
                {!surahs && <option value={parsed.surah}>{t("loading")}</option>}
              </Select>
            </Field>
          </div>
          <div className="w-28">
            <Field label={ayahCount ? t("ayahRange", { n: ayahCount }) : t("ayah")} htmlFor="u-ayah">
              <Input
                id="u-ayah"
                type="number"
                inputMode="numeric"
                min={1}
                max={ayahCount ?? undefined}
                value={ayahNum}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (v >= 1 && (!ayahCount || v <= ayahCount)) go(parsed.surah, v);
                }}
              />
            </Field>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => (ayahNum > 1 ? go(parsed.surah, ayahNum - 1) : parsed.surah > 1 && go(parsed.surah - 1, surahs?.find((s) => s.number === parsed.surah - 1)?.ayahCount ?? 1))} disabled={parsed.surah === 1 && ayahNum === 1} aria-label={t("prevAyah")}>
              <Icon.ChevronLeft className="h-4 w-4" /> {t("prev")}
            </Button>
            <Button variant="secondary" onClick={() => (ayahCount && ayahNum < ayahCount ? go(parsed.surah, ayahNum + 1) : parsed.surah < 114 && go(parsed.surah + 1, 1))} disabled={parsed.surah === 114 && ayahNum === ayahCount} aria-label={t("nextAyah")}>
              {t("next")} <Icon.ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <nav aria-label={t("sections")} className="mt-4 flex flex-wrap gap-1.5 border-t border-line pt-3">
          {sectionNav.map(([id, label]) => (
            <a key={id} href={`#${id}`} className="rounded-full border border-line px-3 py-1 text-xs font-semibold text-ink-soft transition hover:border-accent hover:text-ink">
              {label}
            </a>
          ))}
        </nav>
      </Card>

      {surahError && (
        <Notice tone="error" title={t("quranUnavailable")}>
          {surahError}
        </Notice>
      )}
      {loading && !surah && <Spinner label={t("loadingText")} />}

      {ayah && surah && (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0 space-y-6">
            {/* Arabic */}
            <Card aria-labelledby="arabic">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <AyahNumber n={ayah.n} />
                  <h2 id="arabic" className="scroll-mt-24 font-display text-lg text-ink">
                    {t("originalArabic")}
                  </h2>
                </div>
                <SourceTag kind="scripture">{TEXT_SOURCE.name}</SourceTag>
              </div>
              <p className="quran text-right text-ink" style={{ fontSize: prefs.arabicSize + 4 }} lang="ar">
                {ayah.ar}
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-4">
                <Switch
                  checked={showTranslit}
                  onChange={(on) => {
                    setShowTranslit(on);
                    updatePrefs({ showTransliteration: on }).catch(() => {});
                  }}
                  label={<span className="text-sm font-normal text-ink-soft">{t("showTranslit")}</span>}
                />
                <span className="text-xs text-ink-soft">{t("juzPage", { juz: ayah.juz, page: ayah.page })}</span>
              </div>
              {showTranslit && (
                <div className="mt-3">
                  <p className="text-[15px] italic leading-relaxed text-ink-soft">{ayah.translit}</p>
                  <p className="mt-1 text-[11px] text-ink-soft">{t("translitNote")}</p>
                </div>
              )}
            </Card>

            {/* Translation */}
            <Card aria-labelledby="translation">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 id="translation" className="scroll-mt-24 font-display text-lg text-ink">
                  {t("translationHeading")} <span className="text-sm text-ink-soft">{t("translationNote")}</span>
                </h2>
                <SourceTag kind="translation">
                  {tInfo.name} — {tInfo.translator}
                </SourceTag>
              </div>
              <Select aria-label={t("chooseTranslation")} value={translation} onChange={(e) => setTranslation(e.target.value as TranslationId)} className="sm:max-w-sm">
                {translationsFor(t.lang).map((tr) => (
                  <option key={tr.id} value={tr.id}>
                    {tr.name} — {tr.languageName}
                  </option>
                ))}
              </Select>
              <blockquote className="mt-4 border-s-2 border-accent/60 ps-4 text-[16px] leading-[1.8] text-ink" lang={tInfo.language}>
                {ayah.tr[translation]}
              </blockquote>
              <TranslationNotes ayah={ayah} translation={translation} />
              <p className="mt-2 text-xs text-ink-soft">
                {t("translator", { name: tInfo.translator, language: tInfo.languageName })}
              </p>
            </Card>

            {/* Words */}
            <Card aria-labelledby="words">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 id="words" className="scroll-mt-24 font-display text-lg text-ink">
                  {t("wordByWord")}
                </h2>
                {wordsReady && words.data && <SourceTag kind="words">{words.data.source.name}</SourceTag>}
              </div>
              {!wordsReady && <Spinner label={t("loadingWords")} />}
              {wordsReady && words.error && (
                <Notice tone="warn" title={t("wordsUnavailable")}>
                  {words.error} {t("wordsUnavailableTail")}
                </Notice>
              )}
              {wordsReady && words.data && (
                <>
                  <p className="mb-3 text-xs text-ink-soft">{t("wordsHint")}</p>
                  <ul className="flex flex-wrap justify-end gap-2" dir="rtl" aria-label={t("wordsOfAyah")}>
                    {words.data.words.map((w) => {
                      const saved = !!savedAt(w.position);
                      const sel = selectedPos === w.position;
                      return (
                        <li key={w.position}>
                          <button
                            onClick={() => setSelectedPos(sel ? null : w.position)}
                            aria-pressed={sel}
                            aria-label={t(saved ? "wordAriaSaved" : "wordAria", { n: w.position, meaning: w.meaning ?? t("meaningUnavailable") })}
                            className={cx(
                              "flex min-w-[76px] flex-col items-center gap-1 rounded-xl border px-3 py-2 text-center transition",
                              sel ? "border-accent bg-accent-soft/50" : "border-line hover:border-accent/60 hover:bg-surface-2",
                            )}
                          >
                            <span className="quran text-[24px] leading-[1.7] text-ink" lang="ar">
                              {w.arabic}
                            </span>
                            <span dir="ltr" className="max-w-[120px] text-[11px] leading-tight text-ink-soft">
                              {w.meaning ?? "—"}
                            </span>
                            {saved && <Icon.Check className="h-3 w-3 text-accent" />}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                  {selectedWord && (
                    <div className="toast-in mt-5 rounded-xl border border-accent/40 bg-surface-2/60 p-4" aria-live="polite">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <p className="quran text-[32px] leading-[1.6] text-ink" lang="ar">
                            {selectedWord.arabic}
                          </p>
                          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                            <dt className="text-ink-soft">{t("transliteration")}</dt>
                            <dd className="italic text-ink">{selectedWord.transliteration ?? t("notAvailable")}</dd>
                            <dt className="text-ink-soft">{t("meaning")}</dt>
                            <dd className="text-ink">{selectedWord.meaning ?? t("meaningNotAvailable")}</dd>
                            <dt className="text-ink-soft">{t("root")}</dt>
                            <dd className="text-ink-soft">{t("rootNotAvailable")}</dd>
                            <dt className="text-ink-soft">{t("source")}</dt>
                            <dd className="text-ink-soft">{words.data.source.name}</dd>
                          </dl>
                        </div>
                        {savedAt(selectedWord.position) ? (
                          <Badge tone="gold">
                            <Icon.Check className="h-3 w-3" /> {t("inVocab")}
                          </Badge>
                        ) : (
                          <Button size="sm" onClick={() => saveWord(selectedWord)} disabled={!selectedWord.meaning}>
                            <Icon.Plus className="h-4 w-4" /> {t("saveToVocab")}
                          </Button>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}
            </Card>

            {/* Tafsir */}
            <Card aria-labelledby="tafsir">
              <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <h2 id="tafsir" className="scroll-mt-24 font-display text-lg text-ink">
                  {t("tafsirHeading")}
                </h2>
                <label className="flex items-center gap-2 text-sm">
                  <span className="text-ink-soft">{t("source")}</span>
                  <Select className="h-9 max-w-[260px]" value={tafsirId} onChange={(e) => setTafsirId(e.target.value)}>
                    {TAFSIRS.map((tf) => (
                      <option key={tf.id} value={tf.id}>
                        {tf.name} ({tf.language.toUpperCase()})
                      </option>
                    ))}
                  </Select>
                </label>
              </div>
              <SourceTag kind="tafsir">
                {tafsirInfo.name} — {tafsirInfo.author}
              </SourceTag>
              <div className="mt-4">
                {!tafsirReady && <Spinner label={t("loadingTafsir")} />}
                {tafsirReady && tafsir.error && (
                  <Notice tone="warn" title={t("tafsirUnavailable")}>
                    {tafsir.error} {t("tafsirUnavailableTail")}
                  </Notice>
                )}
                {tafsirReady && tafsir.data && (
                  <>
                    <p className="mb-3 text-xs text-ink-soft">
                      {t("via", { provider: tafsir.data.provider })}
                      {tafsir.data.covers.length > 1 && <> · {t("covers", { from: tafsir.data.covers[0], to: tafsir.data.covers[tafsir.data.covers.length - 1].split(":")[1] })}</>}
                    </p>
                    <div className={cx("max-h-[520px] space-y-3 overflow-y-auto pe-2 text-[15px] leading-[1.8] text-ink", tafsir.data.language === "ar" && "arabic text-right text-[19px]")} dir={tafsir.data.language === "ar" ? "rtl" : "ltr"} lang={tafsir.data.language}>
                      {tafsir.data.paragraphs.map((p, i) => (
                        <p key={i}>{p}</p>
                      ))}
                    </div>
                    <p className="mt-3 text-[11px] text-ink-soft">{t("tafsirNote")}</p>
                  </>
                )}
              </div>
            </Card>

            {/* Context */}
            <Card aria-labelledby="context">
              <h2 id="context" className="mb-3 scroll-mt-24 font-display text-lg text-ink">
                {t("contextHeading")}
              </h2>
              <div className="grid gap-3 md:grid-cols-2">
                <Notice title={t("historicalContext")}>{t("historicalBody")}</Notice>
                <Notice title={t("relatedAyahs")}>{t("relatedBody")}</Notice>
              </div>
            </Card>

            {/* Reflection */}
            <Card aria-labelledby="reflect">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 id="reflect" className="scroll-mt-24 font-display text-lg text-ink">
                  {t("reflectionHeading")}
                </h2>
                <SourceTag kind="user">{t("privateToYou")}</SourceTag>
              </div>
              <Field label={t("reflectLabel", { key })} htmlFor="u-reflect" hint={t("reflectHint")}>
                <Textarea id="u-reflect" rows={4} value={reflection} onChange={(e) => setReflection(e.target.value)} maxLength={5000} placeholder={t("reflectPlaceholder")} />
              </Field>
              <div className="mt-3 flex justify-end">
                <Button onClick={saveReflection} disabled={!reflection.trim() || savingReflection}>
                  {savingReflection ? t("saving") : t("saveReflection")}
                </Button>
              </div>
              {ayahJournal.length > 0 && (
                <ul className="mt-5 space-y-2 border-t border-line pt-4">
                  {ayahJournal.map((j) => (
                    <li key={j.id}>
                      <Link href={`/journal?entry=${j.id}`} className="block rounded-lg border border-line px-3 py-2 transition hover:border-accent">
                        <span className="text-sm font-semibold text-ink">{j.title || t("untitled")}</span>
                        <span className="ms-2 text-xs text-ink-soft">{formatDate(j.updatedAt, prefs.uiLang)}</span>
                        <span className="mt-0.5 block truncate text-sm text-ink-soft">{j.body}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          {/* Sidebar */}
          <aside className="space-y-6" aria-label={t("studyTools")}>
            <Card>
              <SectionTitle eyebrow={t("savedEyebrow")} title={t("vocabFromAyah")} />
              {ayahVocab.length === 0 ? (
                <p className="text-sm text-ink-soft">{t("vocabEmpty")}</p>
              ) : (
                <ul className="space-y-2">
                  {ayahVocab.map((w) => (
                    <li key={w.id} className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2">
                      <span className="text-sm text-ink-soft">{w.meaning}</span>
                      <span className="quran text-[20px] leading-[1.6] text-ink" lang="ar">
                        {w.arabic}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <LinkButton href="/vocabulary" variant="ghost" size="sm" className="mt-3">
                {t("openVocabTrainer")} <Icon.Arrow className="h-3.5 w-3.5" />
              </LinkButton>
            </Card>
            <Card>
              <SectionTitle eyebrow={t("practiceEyebrow")} title={t("keepGoing")} />
              <div className="flex flex-col gap-2">
                <LinkButton href={`/memorize?surah=${parsed.surah}&from=${ayahNum}&to=${ayahNum}`} variant="secondary">
                  <Icon.Brain className="h-4 w-4" /> {t("memoriseAyah")}
                </LinkButton>
                <LinkButton href={`/quran/${parsed.surah}#ayah-${ayahNum}`} variant="secondary">
                  <Icon.Book className="h-4 w-4" /> {t("readInContext")}
                </LinkButton>
                <LinkButton href={`/tutor?key=${key}`} variant="secondary">
                  <Icon.Chat className="h-4 w-4" /> {t("askAboutAyah")}
                </LinkButton>
              </div>
            </Card>
            <Notice title={t("sourcesTitle")}>{t("sourcesBody")}</Notice>
          </aside>
        </div>
      )}
    </div>
  );
}
