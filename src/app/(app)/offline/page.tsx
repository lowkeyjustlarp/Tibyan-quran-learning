"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Checkbox } from "@/components/controls";
import { Button, Card, EmptyState, LinkButton, Notice, PageHeader, ProgressBar, SectionTitle, cx } from "@/components/ui";
import { Icon } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { progressLabel } from "@/components/offline/DownloadSurahButton";
import { useUserData } from "@/lib/data/UserDataProvider";
import { useSurahList } from "@/lib/quran/hooks";
import { RECITERS } from "@/lib/quran/sources";
import {
  cachedSurahs,
  downloadForRevision,
  downloadSurah,
  estimateStorage,
  offlineSupported,
  reconcileDownloads,
  removeSurah,
  useDownloads,
  type DownloadEntry,
  type DownloadProgress,
  type StorageInfo,
} from "@/lib/offline/downloads";
import { formatBytes } from "@/lib/offline/helpers";
import { useOnline } from "@/lib/offline/useOnline";
import { useMessages } from "@/lib/useMessages";
import { offlineMsgs } from "@/messages/offline";

export default function OfflinePage() {
  const m = useMessages(offlineMsgs);
  const toast = useToast();
  const online = useOnline();
  const { prefs, data } = useUserData();
  const { data: surahs } = useSurahList();
  const index = useDownloads();
  const downloads = useMemo(() => Object.values(index).sort((a, b) => a.surah - b.surah), [index]);
  const [supported, setSupported] = useState(true);
  const [storage, setStorage] = useState<StorageInfo | null>(null);
  const [autoCached, setAutoCached] = useState<number[]>([]);
  const [rowBusy, setRowBusy] = useState<Record<number, DownloadProgress | null>>({});
  const [reviewAudio, setReviewAudio] = useState(false);
  const [review, setReview] = useState<{ surah: number; i: number; count: number; progress: DownloadProgress } | null>(null);
  const [reviewBusy, setReviewBusy] = useState(false);
  const abort = useRef<AbortController | null>(null);

  const reciter = RECITERS.find((r) => r.id === prefs.reciter) ?? RECITERS[0];
  const nameOf = (n: number) => surahs?.find((s) => s.number === n)?.transliteration ?? `${n}`;
  const date = (iso: string) => new Intl.DateTimeFormat(m.lang, { dateStyle: "medium" }).format(new Date(iso));

  const refresh = useCallback(async () => {
    const [info, cached] = await Promise.all([estimateStorage(), cachedSurahs(), reconcileDownloads()]);
    setStorage(info);
    setAutoCached(cached);
  }, []);

  useEffect(() => {
    const ok = offlineSupported();
    // Browser capabilities are only known after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSupported(ok);
    if (ok) refresh().catch(() => {});
    return () => abort.current?.abort();
  }, [refresh]);

  const reviewSurahs = useMemo(() => [...new Set(data.passages.map((p) => p.surah))].sort((a, b) => a - b), [data.passages]);
  const extraCached = autoCached.filter((n) => !index[String(n)]);

  const fail = (e: unknown) => (e as Error)?.name !== "AbortError" && toast(m("failed", { reason: e instanceof Error ? e.message : String(e) }), "error");

  const redownload = async (e: DownloadEntry, audio: boolean) => {
    setRowBusy((b) => ({ ...b, [e.surah]: null }));
    try {
      await downloadSurah(e.surah, { translation: prefs.translation, includeAudio: audio, reciter: audio ? (e.audio && e.reciter ? e.reciter : reciter.id) : undefined, onProgress: (p) => setRowBusy((b) => ({ ...b, [e.surah]: p })) });
      toast(m("downloaded", { n: e.surah }), "success");
    } catch (err) {
      fail(err);
    } finally {
      setRowBusy((b) => {
        const next = { ...b };
        delete next[e.surah];
        return next;
      });
      refresh().catch(() => {});
    }
  };

  const remove = async (n: number) => {
    try {
      await removeSurah(n);
      toast(m("removed", { n }));
    } catch (e) {
      fail(e);
    }
    refresh().catch(() => {});
  };

  const downloadReview = async () => {
    setReviewBusy(true);
    abort.current = new AbortController();
    try {
      const res = await downloadForRevision(reviewSurahs, {
        translation: prefs.translation,
        includeAudio: reviewAudio,
        reciter: reciter.id,
        signal: abort.current.signal,
        onProgress: (p) => setReview({ surah: p.surah, i: p.index + 1, count: p.count, progress: p.progress }),
      });
      if (res.ok.length) toast(m.tn("reviewDone", res.ok.length), "success");
      if (res.failed.length) toast(m("reviewFailed", { list: res.failed.map(nameOf).join(", ") }), "error");
    } catch (e) {
      fail(e);
    } finally {
      setReviewBusy(false);
      setReview(null);
      abort.current = null;
      refresh().catch(() => {});
    }
  };

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader eyebrow={m("eyebrow")} title={m("title")} description={m("desc")} />

      <div className="mb-6" aria-live="polite">
        <Notice tone={online ? "info" : "warn"}>{online ? m("onlineNow") : m("offlineNow")}</Notice>
      </div>

      {!supported && (
        <div className="mb-6">
          <Notice tone="error">{m("unsupported")}</Notice>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0 space-y-6">
          <Card aria-labelledby="offline-downloads">
            <SectionTitle id="offline-downloads" title={m("downloadedTitle")} />
            {downloads.length === 0 ? (
              <EmptyState title={m("noDownloads")} icon={<Icon.Download className="h-8 w-8" />} action={<LinkButton href="/quran" variant="secondary">{m("browse")}</LinkButton>}>
                {m("noDownloadsBody")}
              </EmptyState>
            ) : (
              <ul className="divide-y divide-line">
                {downloads.map((e) => {
                  const busy = e.surah in rowBusy;
                  return (
                    <li key={e.surah} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-ink">
                          <Link href={`/quran/${e.surah}`} className="hover:text-accent">
                            {e.surah}. {nameOf(e.surah)}
                          </Link>
                        </p>
                        <p className="mt-0.5 text-xs text-ink-soft">
                          {m.tn("ayahCount", e.ayahs)} · {e.audio ? m.tn("audioFiles", e.audioFiles) : m("textOnly")} · {m("savedOn", { date: date(e.at) })}
                          {e.bytes ? ` · ${m("textSize", { size: formatBytes(e.bytes, m.lang) })}` : ""}
                        </p>
                        {busy && (
                          <p className="mt-1 text-xs font-semibold text-accent" role="status">
                            {progressLabel(m, rowBusy[e.surah])}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <LinkButton href={`/quran/${e.surah}`} size="sm" variant="secondary">
                          {m("open")}
                        </LinkButton>
                        <Button size="sm" variant="ghost" disabled={busy || !online} onClick={() => redownload(e, e.audio)}>
                          {m("update")}
                        </Button>
                        <Button size="sm" variant="ghost" disabled={busy || !online} onClick={() => redownload(e, !e.audio)}>
                          {e.audio ? m("removeAudio") : m("addAudio")}
                        </Button>
                        <Button size="sm" variant="danger" disabled={busy} onClick={() => remove(e.surah)} aria-label={`${m("remove")}: ${nameOf(e.surah)}`}>
                          <Icon.X className="h-3.5 w-3.5" aria-hidden /> {m("remove")}
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            {extraCached.length > 0 && <p className="mt-4 text-xs leading-relaxed text-ink-soft">{m("alsoCached", { list: extraCached.map(nameOf).join(", ") })}</p>}
          </Card>

          <Card aria-labelledby="offline-review">
            <SectionTitle id="offline-review" title={m("reviewTitle")} />
            {reviewSurahs.length === 0 ? (
              <p className="text-sm text-ink-soft">{m("reviewNone")}</p>
            ) : (
              <>
                <p className="mb-3 text-sm leading-relaxed text-ink-soft">{m("reviewBody")}</p>
                <p className="mb-4 text-xs text-ink-soft">{reviewSurahs.map(nameOf).join(" · ")}</p>
                <Checkbox checked={reviewAudio} onChange={setReviewAudio} disabled={reviewBusy}>
                  {m("includeAudioWith", { reciter: reciter.name })}
                </Checkbox>
                {reviewAudio && <p className="mt-2 text-xs leading-relaxed text-ink-soft">{m("audioNote")}</p>}
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  {reviewBusy ? (
                    <>
                      <span role="status" className="text-sm font-semibold text-accent">
                        {review ? `${m("reviewProgress", { surah: nameOf(review.surah), i: review.i, count: review.count })} ${progressLabel(m, review.progress)}` : m("downloading")}
                      </span>
                      <Button size="sm" variant="ghost" onClick={() => abort.current?.abort()}>
                        {m("cancel")}
                      </Button>
                    </>
                  ) : (
                    <Button onClick={downloadReview} disabled={!online || !supported}>
                      <Icon.Download className="h-4 w-4" aria-hidden /> {m.tn("reviewButton", reviewSurahs.length)}
                    </Button>
                  )}
                </div>
                {reviewBusy && review && <ProgressBar className="mt-3" value={review.i - 1} max={review.count} label={m("downloading")} />}
              </>
            )}
          </Card>
        </div>

        <aside className="min-w-0 space-y-6">
          <Card aria-labelledby="offline-storage">
            <SectionTitle id="offline-storage" title={m("storageTitle")} />
            {storage?.usage != null && storage.quota ? (
              <>
                <ProgressBar value={storage.usage} max={storage.quota} label={m("storageTitle")} />
                <p className="mt-2 text-xs text-ink-soft">{m("storageUsed", { used: formatBytes(storage.usage, m.lang), quota: formatBytes(storage.quota, m.lang) })}</p>
              </>
            ) : (
              <p className="text-xs text-ink-soft">{m("storageUnknown")}</p>
            )}
            {storage?.persisted != null && <p className={cx("mt-3 text-xs leading-relaxed", storage.persisted ? "text-ink-soft" : "text-ink")}>{storage.persisted ? m("persisted") : m("notPersisted")}</p>}
          </Card>

          <Card aria-labelledby="offline-works">
            <SectionTitle id="offline-works" title={m("worksTitle")} />
            <ul className="space-y-2 text-sm text-ink">
              {(["worksRead", "worksPractice", "worksJournal", "worksProgress"] as const).map((k) => (
                <li key={k} className="flex gap-2">
                  <Icon.Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
                  {m(k)}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs leading-relaxed text-ink-soft">{m("worksSync")}</p>
          </Card>

          <Card aria-labelledby="offline-needs">
            <SectionTitle id="offline-needs" title={m("needsTitle")} />
            <ul className="space-y-2 text-sm text-ink-soft">
              {(["needsTutor", "needsWords", "needsTafsir", "needsSignIn", "needsAudio"] as const).map((k) => (
                <li key={k} className="flex gap-2">
                  <Icon.X className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                  {m(k)}
                </li>
              ))}
            </ul>
          </Card>
        </aside>
      </div>
    </div>
  );
}
