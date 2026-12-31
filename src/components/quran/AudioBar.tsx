"use client";
import { RECITERS } from "@/lib/quran/sources";
import { Icon } from "@/components/icons";
import { Select } from "@/components/ui";
import { useMessages } from "@/lib/useMessages";
import { quranMsgs } from "@/messages/quran";

interface Props {
  label: string;
  playing: boolean;
  loading: boolean;
  error: string | null;
  pass: number;
  repeat: number;
  reciter: string;
  onToggle(): void;
  onPrev(): void;
  onNext(): void;
  onStop(): void;
  onRepeat(n: number): void;
  onReciter(id: string): void;
}

export function AudioBar(p: Props) {
  const m = useMessages(quranMsgs);
  const btn = "inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-soft transition hover:bg-surface-2 hover:text-ink";
  return (
    <div className="sticky bottom-[72px] z-30 mt-6 md:bottom-4" role="region" aria-label={m("player")}>
      <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-line bg-surface/95 px-3 py-2 shadow-soft backdrop-blur">
        <div className="flex items-center">
          <button className={btn} onClick={p.onPrev} aria-label={m("prevAyah")}>
            <Icon.ChevronLeft className="h-4 w-4" />
          </button>
          <button className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary text-on-primary" onClick={p.onToggle} aria-label={p.playing ? m("pauseRecitation") : m("playRecitation")}>
            {p.loading ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-on-primary/40 border-t-on-primary" /> : p.playing ? <Icon.Pause className="h-4 w-4" /> : <Icon.Play className="h-4 w-4" />}
          </button>
          <button className={btn} onClick={p.onNext} aria-label={m("nextAyah")}>
            <Icon.ChevronRight className="h-4 w-4" />
          </button>
          <button className={btn} onClick={p.onStop} aria-label={m("stopRecitation")}>
            <Icon.X className="h-4 w-4" />
          </button>
        </div>
        <div className="min-w-0 flex-1 text-xs">
          <p className="truncate font-semibold text-ink" aria-live="polite">
            {p.label}
            {p.repeat > 1 && p.playing && <span className="ms-1 text-ink-soft">· {m("repeatPass", { pass: p.pass, total: p.repeat })}</span>}
          </p>
          {p.error ? <p className="text-danger">{p.error}</p> : <p className="truncate text-ink-soft">{m("recitationSource", { source: "Islamic Network CDN" })}</p>}
        </div>
        <label className="flex items-center gap-1.5 text-xs text-ink-soft">
          <Icon.Repeat className="h-4 w-4" />
          <span className="sr-only">{m("repeatEach")}</span>
          <Select className="h-8 w-[70px] text-xs" value={p.repeat} onChange={(e) => p.onRepeat(Number(e.target.value))}>
            {[1, 2, 3, 5, 7, 10].map((n) => (
              <option key={n} value={n}>
                ×{n}
              </option>
            ))}
          </Select>
        </label>
        <label className="text-xs">
          <span className="sr-only">{m("reciter")}</span>
          <Select className="h-8 max-w-[170px] text-xs" value={p.reciter} onChange={(e) => p.onReciter(e.target.value)}>
            {RECITERS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </Select>
        </label>
      </div>
    </div>
  );
}
