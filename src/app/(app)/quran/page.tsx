"use client";
import Link from "next/link";
import { Suspense, useDeferredValue, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSurahList } from "@/lib/quran/hooks";
import { quran } from "@/lib/quran/client";
import { searchAyahs, searchSurahs, parseAyahReference, type AyahHit } from "@/lib/quran/search";
import type { SearchRow } from "@/lib/quran/types";
import { TEXT_SOURCE } from "@/lib/quran/sources";
import { useUserData } from "@/lib/data/UserDataProvider";
import { Badge, Input, LinkButton, Notice, PageHeader, Segmented, Spinner, cx } from "@/components/ui";
import { Icon } from "@/components/icons";
import { AyahNumber } from "@/components/quran/AyahNumber";
import { Tilt } from "@/components/Tilt";
import { useMessages } from "@/lib/useMessages";
import { mushafMsgs } from "@/messages/mushaf";
import { quranMsgs } from "@/messages/quran";
import { OfflineBadge } from "@/components/offline/OfflineBadge";

type Filter = "all" | "Meccan" | "Medinan" | "bookmarked";

function Explorer() {
  const params = useSearchParams();
  const router = useRouter();
  const { data: surahs, error, loading } = useSurahList();
  const { data: userData } = useUserData();
  const m = useMessages(quranMsgs);
  const mushaf = useMessages(mushafMsgs);
  const [q, setQ] = useState(params.get("q") ?? "");
  const [filter, setFilter] = useState<Filter>("all");
  const dq = useDeferredValue(q);
  const [index, setIndex] = useState<SearchRow[] | null>(null);
  const [indexError, setIndexError] = useState<string | null>(null);

  useEffect(() => {
    const id = setTimeout(() => router.replace(dq ? `/quran?q=${encodeURIComponent(dq)}` : "/quran", { scroll: false }), 400);
    return () => clearTimeout(id);
  }, [dq, router]);

  const wantsAyahSearch = dq.trim().length >= 3 && !/^\d+$/.test(dq.trim());
  useEffect(() => {
    if (!wantsAyahSearch || index) return;
    quran.getSearchIndex().then(setIndex).catch((e: Error) => setIndexError(e.message));
  }, [wantsAyahSearch, index]);

  const bookmarkedSurahs = useMemo(() => new Set(userData.bookmarks.map((b) => b.surah)), [userData.bookmarks]);
  const list = useMemo(() => {
    if (!surahs) return [];
    const base = searchSurahs(surahs, dq);
    return base.filter((s) => (filter === "all" ? true : filter === "bookmarked" ? bookmarkedSurahs.has(s.number) : s.revelationType === filter));
  }, [surahs, dq, filter, bookmarkedSurahs]);

  const ref = parseAyahReference(dq);
  const ayahResults = useMemo<{ hits: AyahHit[]; total: number } | null>(() => (wantsAyahSearch && index ? searchAyahs(index, dq, 40) : null), [wantsAyahSearch, index, dq]);
  const nameOf = (n: number) => surahs?.find((s) => s.number === n)?.transliteration ?? "";

  return (
    <>
      <PageHeader
        eyebrow={m("eyebrow")}
        title={m("title")}
        description={m("desc")}
        actions={
          <LinkButton href="/mushaf" variant="secondary">
            <Icon.Mushaf className="h-4 w-4" /> {mushaf("open")}
          </LinkButton>
        }
      />

      <div className="sticky top-14 z-20 -mx-4 mb-6 bg-canvas/90 px-4 py-3 backdrop-blur md:top-0 md:mx-0 md:px-0">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <label className="relative flex-1">
            <span className="sr-only">{m("searchLabel")}</span>
            <Icon.Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Al-Kahf, 36, 2:255, رحمة, mercy, rahmat…" className="h-11 ps-9" type="search" />
          </label>
          <Segmented<Filter>
            label={m("filterLabel")}
            value={filter}
            onChange={setFilter}
            size="sm"
            options={[
              { value: "all", label: m("all") },
              { value: "Meccan", label: m("meccan") },
              { value: "Medinan", label: m("medinan") },
              { value: "bookmarked", label: m("bookmarked") },
            ]}
          />
        </div>
      </div>

      {error && <Notice tone="error" title={m("loadError")}>{error}</Notice>}
      {loading && <Spinner label={m("loadingSurahs")} />}

      {ref?.ayah && surahs && (
        <Link href={`/quran/${ref.surah}#ayah-${ref.ayah}`} className="mb-6 flex items-center justify-between rounded-xl border border-accent/50 bg-accent-soft/30 p-4 transition hover:bg-accent-soft/50">
          <span className="font-semibold text-ink">
            {m("goTo", { name: nameOf(ref.surah), ref: `${ref.surah}:${ref.ayah}` })}
          </span>
          <Icon.Arrow className="h-4 w-4 text-accent" />
        </Link>
      )}

      {surahs && (
        <>
          <p className="mb-3 text-xs text-ink-soft" aria-live="polite">
            {m.tn("surahCount", list.length)}
            {dq && m("matching", { q: dq })}
          </p>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {list.map((s) => (
              <li key={s.number} className="min-w-0">
                <Tilt className="rounded-2xl">
                <Link href={`/quran/${s.number}`} className="group flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 transition duration-300 hover:border-accent/60 hover:shadow-soft">
                  <AyahNumber n={s.number} className="h-11 w-11 text-[13px]" />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 font-semibold text-ink">
                      <span className="truncate">{s.transliteration}</span>
                      <OfflineBadge surah={s.number} className="shrink-0" />
                    </p>
                    <p className="truncate text-xs text-ink-soft">
                      {s.translation} · {m.tn("ayahCount", s.ayahCount)}
                    </p>
                  </div>
                  <div className="text-end">
                    <p className="arabic text-xl text-ink transition-colors group-hover:text-accent" lang="ar">
                      {s.nameArabic.replace(/^سُورَةُ\s*/, "")}
                    </p>
                    <p className="text-[10px] uppercase tracking-wider text-ink-soft">{s.revelationType === "Meccan" ? m("meccan") : m("medinan")}</p>
                  </div>
                </Link>
                </Tilt>
              </li>
            ))}
          </ul>
          {!list.length && !wantsAyahSearch && <p className="py-10 text-center text-ink-soft">{m("noSurahs")}</p>}
        </>
      )}

      {wantsAyahSearch && (
        <section className="mt-10" aria-labelledby="ayah-results">
          <h2 id="ayah-results" className="mb-1 font-display text-xl text-ink">
            {m("ayahsContaining", { q: dq })}
          </h2>
          <p className="mb-4 text-xs text-ink-soft">{m("searchNote")}</p>
          {indexError && <Notice tone="error">{indexError}</Notice>}
          {!index && !indexError && <Spinner label={m("loadingIndex")} />}
          {ayahResults && (
            <>
              <p className="mb-3 text-xs text-ink-soft" aria-live="polite">
                {m.tn("results", ayahResults.total)}
                {ayahResults.total > ayahResults.hits.length && m("showingFirst", { n: ayahResults.hits.length })}
              </p>
              <ul className="space-y-2">
                {ayahResults.hits.map((h) => (
                  <li key={`${h.surah}:${h.ayah}:${h.field}`}>
                    <Link href={`/quran/${h.surah}#ayah-${h.ayah}`} className="block rounded-xl border border-line bg-surface p-4 transition hover:border-accent/60">
                      <div className="mb-2 flex items-center gap-2">
                        <Badge tone="gold">
                          {nameOf(h.surah)} {h.surah}:{h.ayah}
                        </Badge>
                        <span className="text-[11px] text-ink-soft">{h.field === "arabic" ? m("arabicSimple") : h.field === "en" ? "Saheeh International" : "Kemenag RI"}</span>
                      </div>
                      <p className={cx("line-clamp-2 text-sm text-ink", h.field === "arabic" && "arabic text-right text-lg")} lang={h.field === "arabic" ? "ar" : h.field}>
                        {h.snippet}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
              {!ayahResults.total && <p className="py-6 text-center text-ink-soft">{m("noAyahs")}</p>}
            </>
          )}
        </section>
      )}

      <p className="mt-12 text-center text-[11px] text-ink-soft">
        {m("textSource", { name: TEXT_SOURCE.name, provider: TEXT_SOURCE.provider })}
      </p>
    </>
  );
}

export default function QuranPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <Explorer />
    </Suspense>
  );
}
