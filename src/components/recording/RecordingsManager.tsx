"use client";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Button, Dialog, Notice, cx } from "@/components/ui";
import { Icon } from "@/components/icons";
import { formatDate } from "@/lib/dates";
import { useSurahList } from "@/lib/quran/hooks";
import { useMessages } from "@/lib/useMessages";
import { langInfo } from "@/lib/languages";
import { deleteAllRecordings, deleteRecording, formatBytes, formatDuration, groupByPassage, listRecordings, onRecordingsChange, type Recording } from "@/lib/recordings";
import { recordingMsgs } from "@/messages/recording";
import { MicIcon } from "./RecitationRecorder";
import { useRecordingPlayer } from "./useRecordingPlayer";

const noopSubscribe = () => () => {};
const hasIdb = () => typeof indexedDB !== "undefined";
const DATE_OPTS: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" };

/** Settings panel: storage used by private recordings, per-passage list, and deletion controls. */
export function RecordingsManager({ className }: { className?: string }) {
  const t = useMessages(recordingMsgs);
  const available = useSyncExternalStore(noopSubscribe, hasIdb, () => null);
  const surahs = useSurahList();
  const player = useRecordingPlayer();
  const [recs, setRecs] = useState<Recording[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [actionError, setActionError] = useState(false);
  const [notice, setNotice] = useState<"deleted" | "allDeleted" | null>(null);
  const [pending, setPending] = useState<Recording | "all" | null>(null);

  useEffect(() => {
    if (!available) return;
    let alive = true;
    const load = () =>
      listRecordings()
        .then((r) => {
          if (!alive) return;
          setRecs(r);
          setLoadError(false);
        })
        .catch(() => {
          if (!alive) return;
          setRecs([]);
          setLoadError(true);
        });
    load();
    const off = onRecordingsChange(load);
    return () => {
      alive = false;
      off();
    };
  }, [available]);

  const groups = useMemo(() => groupByPassage(recs ?? []), [recs]);
  const bytes = useMemo(() => (recs ?? []).reduce((n, r) => n + (r.size || 0), 0), [recs]);
  const locale = langInfo(t.lang).locale;
  const size = (b: number) => formatBytes(b, locale);
  const date = (iso: string) => formatDate(iso, t.lang, DATE_OPTS);
  const surahName = (n: number) => surahs.data?.find((s) => s.number === n)?.transliteration ?? t("surahFallback", { n });
  const passageLabel = (s: number, from: number, to: number) => (from === to ? t("passageSingle", { surah: surahName(s), from }) : t("passageRange", { surah: surahName(s), from, to }));

  const confirm = async () => {
    const p = pending;
    setPending(null);
    if (!p) return;
    setActionError(false);
    try {
      if (p === "all") {
        player.stop();
        await deleteAllRecordings();
        setNotice("allDeleted");
      } else {
        if (player.currentId === p.id) player.stop();
        await deleteRecording(p.id);
        setNotice("deleted");
      }
    } catch {
      setActionError(true);
    }
  };

  const count = recs?.length ?? 0;

  return (
    <section aria-labelledby="recordings-manager-title" className={cx("flex flex-col gap-4", className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id="recordings-manager-title" className="flex items-center gap-2 font-display text-lg text-ink">
            <MicIcon className="h-5 w-5 text-accent" />
            {t("mgrTitle")}
          </h3>
          <p className="mt-0.5 text-sm text-ink-soft" aria-live="polite">
            {recs == null ? (available === false ? "" : t("loading")) : t.tn("mgrSummary", count, { size: size(bytes) })}
          </p>
        </div>
        {count > 0 && (
          <Button variant="danger" size="sm" onClick={() => setPending("all")}>
            {t("deleteAll")}
          </Button>
        )}
      </div>

      <p className="text-xs leading-relaxed text-ink-soft">
        {t("privacy")} {t("storageNote")}
      </p>

      {available === false && <Notice tone="warn">{t("unsupported")}</Notice>}
      {loadError && <Notice tone="error">{t("errLoad")}</Notice>}
      {actionError && <Notice tone="error">{t("errSave")}</Notice>}
      {player.error && <Notice tone="error">{t("errPlay")}</Notice>}
      <p role="status" aria-live="polite" className="sr-only">
        {notice ? t(notice) : ""}
      </p>

      {recs != null && count === 0 && !loadError && <p className="rounded-xl border border-dashed border-line-strong px-4 py-6 text-center text-sm text-ink-soft">{t("mgrEmpty")}</p>}

      {groups.length > 0 && (
        <ul className="flex flex-col gap-3">
          {groups.map((g) => (
            <li key={g.key} className="rounded-xl border border-line bg-surface-2/40 p-3">
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm font-semibold text-ink">{passageLabel(g.surah, g.from, g.to)}</p>
                <p className="text-xs text-ink-soft">
                  {t.tn("groupCount", g.items.length)} · {size(g.bytes)}
                </p>
              </div>
              <ul className="flex flex-col gap-1.5">
                {g.items.map((r) => {
                  const d = date(r.createdAt);
                  const isPlaying = player.currentId === r.id && player.playing;
                  return (
                    <li key={r.id} className={cx("flex items-center gap-2 rounded-lg px-2 py-1.5", isPlaying ? "bg-accent-soft/50" : "bg-surface")}>
                      <Button size="sm" variant="ghost" onClick={() => player.toggle(r)} aria-label={isPlaying ? t("pauseLabel", { date: d }) : t("playLabel", { date: d })}>
                        {isPlaying ? <Icon.Pause className="h-4 w-4" /> : <Icon.Play className="h-4 w-4" />}
                      </Button>
                      <span className="min-w-0 flex-1 truncate text-sm text-ink">{d}</span>
                      <span className="font-mono text-xs tabular-nums text-ink-soft">{formatDuration(r.durationMs)}</span>
                      <span className="hidden text-xs text-ink-soft sm:inline">{size(r.size)}</span>
                      <Button size="sm" variant="ghost" onClick={() => setPending(r)} aria-label={t("deleteLabel", { date: d })} className="text-danger hover:text-danger">
                        <Icon.X className="h-4 w-4" />
                      </Button>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
      )}

      <Dialog
        open={pending != null}
        onClose={() => setPending(null)}
        title={pending === "all" ? t("deleteAllTitle") : t("deleteTitle")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPending(null)}>
              {t("cancel")}
            </Button>
            <Button variant="danger" onClick={confirm}>
              {pending === "all" ? t("deleteAllConfirm") : t("delete")}
            </Button>
          </>
        }
      >
        {pending === "all" ? (
          <p className="text-sm leading-relaxed text-ink-soft">{t.tn("deleteAllBody", count, { size: size(bytes) })}</p>
        ) : pending ? (
          <p className="text-sm leading-relaxed text-ink-soft">{t("deleteBody", { date: date(pending.createdAt), duration: formatDuration(pending.durationMs) })}</p>
        ) : null}
      </Dialog>
    </section>
  );
}

export default RecordingsManager;
