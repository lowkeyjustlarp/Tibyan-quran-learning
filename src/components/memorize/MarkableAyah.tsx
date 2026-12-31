"use client";
import { useMemo, useState } from "react";
import { useUserData } from "@/lib/data/UserDataProvider";
import { tokenize } from "@/lib/practice";
import { addOccurrence, mistakeId, weakWordIndices } from "@/lib/mistakes";
import type { Mistake } from "@/lib/data/types";
import { useMessages } from "@/lib/useMessages";
import { mistakeMessages } from "@/messages/mistakes";
import { Icon } from "@/components/icons";
import { cx } from "@/lib/cx";

/** Undoable mistake marking within one practice/review session. */
export function useMistakeMarks(source: Mistake["source"]) {
  const { data, put, remove } = useUserData();
  // id -> the record as it was before this session touched it (null = didn't exist)
  const [touched, setTouched] = useState<Record<string, Mistake | null>>({});
  const isMarked = (id: string) => id in touched;
  const toggle = (m: { kind: Mistake["kind"]; surah: number; ayah: number; wordIndex?: number | null; word?: string | null }) => {
    const id = mistakeId(m.surah, m.ayah, m.kind === "word" ? (m.wordIndex ?? null) : null);
    const current = data.mistakes.find((x) => x.id === id);
    if (id in touched) {
      const before = touched[id];
      (before ? put("mistakes", before) : remove("mistakes", id)).catch(() => {});
      setTouched((t) => {
        const next = { ...t };
        delete next[id];
        return next;
      });
    } else {
      put("mistakes", addOccurrence(current, { ...m, source })).catch(() => {});
      setTouched((t) => ({ ...t, [id]: current ?? null }));
    }
  };
  return { isMarked, toggle, count: Object.keys(touched).length, mistakes: data.mistakes };
}

interface Props {
  surah: number;
  ayah: number;
  /** Verified Arabic text of the ayah — rendered exactly, word by word. */
  text: string;
  arabicSize: number;
  marks: ReturnType<typeof useMistakeMarks>;
  marking: boolean;
  className?: string;
  suffix?: React.ReactNode;
}

/**
 * Renders an ayah's original words. In marking mode each word is a toggle that
 * records it as forgotten; words forgotten before carry a dotted underline.
 */
export function MarkableAyah({ surah, ayah, text, arabicSize, marks, marking, className, suffix }: Props) {
  const m = useMessages(mistakeMessages);
  const tokens = useMemo(() => tokenize(text), [text]);
  const weak = useMemo(() => weakWordIndices(marks.mistakes, surah, ayah), [marks.mistakes, surah, ayah]);
  return (
    <p className={cx("quran text-right text-ink", className)} style={{ fontSize: arabicSize }} lang="ar">
      {tokens.map((tk) => {
        const id = mistakeId(surah, ayah, tk.index);
        const marked = marks.isMarked(id);
        const wasWeak = weak.has(tk.index);
        if (!marking || !tk.isWord)
          return (
            <span key={tk.index} className={cx(wasWeak && "decoration-danger/60 underline decoration-dotted decoration-2 underline-offset-[10px]")} title={wasWeak ? m("stateWeak") : undefined}>
              {tk.text}{" "}
            </span>
          );
        return (
          <span key={tk.index}>
            <button
              type="button"
              onClick={() => marks.toggle({ kind: "word", surah, ayah, wordIndex: tk.index, word: tk.text })}
              aria-pressed={marked}
              aria-label={m("wordAria", { n: tk.index + 1, word: tk.text, state: marked ? m("stateMarked") : wasWeak ? m("stateWeak") : m("stateNone") })}
              className={cx(
                "rounded-md px-0.5 transition-colors duration-200 focus-visible:outline-2",
                marked ? "bg-danger/15 text-danger ring-1 ring-danger/40" : "hover:bg-accent-soft",
                wasWeak && !marked && "underline decoration-danger/60 decoration-dotted decoration-2 underline-offset-[10px]",
              )}
            >
              {tk.text}
            </button>{" "}
          </span>
        );
      })}
      {suffix}
    </p>
  );
}

/** "Mark forgotten words" toggle with a short hint and the session count. */
export function MarkingToggle({ marking, onToggle, count }: { marking: boolean; onToggle: () => void; count: number }) {
  const m = useMessages(mistakeMessages);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={onToggle} aria-pressed={marking} className={cx("inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition", marking ? "border-danger/50 bg-danger/10 text-danger" : "border-line-strong text-ink-soft hover:border-accent hover:text-ink")}>
        <Icon.Pen className="h-3.5 w-3.5" />
        {marking ? m("doneMarking") : m("markWords")}
      </button>
      {marking && <span className="text-xs text-ink-soft">{m("markHint")}</span>}
      {count > 0 && (
        <span className="text-xs font-semibold text-danger" aria-live="polite">
          {m.tn("loggedSession", count)}
        </span>
      )}
    </div>
  );
}

/** Toggle to mark a whole ayah as difficult (undoable this session). */
export function DifficultAyahButton({ surah, ayah, marks }: { surah: number; ayah: number; marks: ReturnType<typeof useMistakeMarks> }) {
  const m = useMessages(mistakeMessages);
  const on = marks.isMarked(mistakeId(surah, ayah, null));
  return (
    <button type="button" onClick={() => marks.toggle({ kind: "ayah", surah, ayah })} aria-pressed={on} className={cx("inline-flex min-h-[32px] items-center gap-1 rounded-md border px-2 text-[11px] font-semibold transition", on ? "border-danger/50 bg-danger/10 text-danger" : "border-line text-ink-soft hover:border-danger/40 hover:text-danger")}>
      {on ? <Icon.Check className="h-3 w-3" /> : <Icon.Plus className="h-3 w-3" />}
      {on ? m("ayahMarked") : m("ayahDifficult")}
    </button>
  );
}
