"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/icons";
import { cx } from "@/lib/cx";
import { useT } from "@/lib/i18n";
import { HUBS } from "@/lib/navigation";
import { jumpTargets, type JumpTarget } from "@/lib/quickJump";
import { useSurahList } from "@/lib/quran/hooks";
import { useMessages } from "@/lib/useMessages";
import { mushafMsgs } from "@/messages/mushaf";
import { navMessages } from "@/messages/nav";
import { quranMsgs } from "@/messages/quran";
import { toolMsgs } from "@/messages/tools";

const OPEN = "tibyan:jump";
const openJump = () => window.dispatchEvent(new Event(OPEN));
const isMac = () => /Mac|iPhone|iPad/.test(navigator.userAgent);

/** Opens the quick jump box. `compact` is the icon used in the phone header. */
export function QuickJumpButton({ compact, className }: { compact?: boolean; className?: string }) {
  const m = useMessages(toolMsgs);
  const mac = useSyncExternalStore(() => () => {}, isMac, () => false);
  if (compact)
    return (
      <button type="button" onClick={openJump} aria-label={m("jump")} className={cx("inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-ink-soft transition hover:bg-surface-2", className)}>
        <Icon.Search className="h-[18px] w-[18px]" />
      </button>
    );
  return (
    <button type="button" onClick={openJump} className={cx("flex w-full items-center gap-2 rounded-lg border border-line bg-surface-2/50 px-3 py-2 text-[13px] text-ink-soft transition hover:border-accent/60 hover:text-ink", className)}>
      <Icon.Search className="h-4 w-4 shrink-0" />
      <span className="min-w-0 flex-1 truncate text-start">{m("jump")}</span>
      <kbd className="shrink-0 rounded border border-line px-1.5 font-sans text-[10px]" dir="ltr">
        {mac ? "⌘K" : "Ctrl K"}
      </kbd>
    </button>
  );
}

export function QuickJump() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = () => setOpen(true);
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "k" || !(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
      e.preventDefault();
      // Do not stack on top of another dialog.
      setOpen((o) => !o && !document.querySelector('[aria-modal="true"]'));
    };
    window.addEventListener(OPEN, show);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener(OPEN, show);
      window.removeEventListener("keydown", onKey);
    };
  }, []);
  return open ? <JumpBox onClose={() => setOpen(false)} /> : null;
}

function JumpBox({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const t = useT();
  const m = useMessages(toolMsgs);
  const n = useMessages(navMessages);
  const q = useMessages(quranMsgs);
  const mushaf = useMessages(mushafMsgs);
  const { data: surahs } = useSurahList();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);

  const screens = [{ href: "/dashboard", label: n("today") }, ...HUBS.flatMap((h) => h.items.map((i) => ({ href: i.href, label: "i18n" in i.label ? t(i.label.i18n) : n(i.label.nav) }))), { href: "/settings", label: n("settings") }];
  const screenKey = screens.map((s) => s.label).join("|");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const targets = useMemo(() => jumpTargets(query, surahs ?? [], screens), [query, surahs, screenKey]);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    input.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      before?.focus();
    };
  }, []);
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [index, query]);

  const describe = (x: JumpTarget): [icon: keyof typeof Icon, label: string, detail: string] => {
    switch (x.kind) {
      case "ayah":
        return [x.mushaf ? "Mushaf" : "Book", `${x.surah.transliteration} ${x.surah.number}:${x.ayah}`, x.mushaf ? mushaf("title") : t("nav.quran")];
      case "surah":
        return ["Book", `${x.surah.number}. ${x.surah.transliteration}`, x.surah.nameArabic];
      case "page":
        return ["Mushaf", mushaf("pageOf", { n: x.n }), mushaf("title")];
      case "juz":
        return ["Mushaf", q("juz", { n: x.n }), mushaf("title")];
      case "screen":
        return ["Arrow", x.label, ""];
      case "search":
        return ["Search", m("jumpSearch", { q: x.q }), ""];
    }
  };
  const choose = (x: JumpTarget | undefined) => {
    if (!x) return;
    onClose();
    router.push(x.href);
  };

  return (
    <div className="overlay-in fixed inset-0 z-[80] flex justify-center bg-black/55 px-4 pt-[12vh] backdrop-blur-md" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={m("jump")} className="dialog-in h-fit w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl">
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Icon.Search className="h-5 w-5 shrink-0 text-accent" />
          <input
            ref={input}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === "Escape") onClose();
              else if (e.key === "ArrowDown") setIndex((i) => (i + 1) % Math.max(1, targets.length));
              else if (e.key === "ArrowUp") setIndex((i) => (i - 1 + targets.length) % Math.max(1, targets.length));
              else if (e.key === "Enter") choose(targets[index]);
              else if (e.key !== "Tab") return;
              e.preventDefault();
            }}
            placeholder={m("jumpHint")}
            role="combobox"
            aria-expanded="true"
            aria-controls="jump-list"
            aria-activedescendant={targets.length ? `jump-${index}` : undefined}
            aria-label={m("jump")}
            autoComplete="off"
            spellCheck={false}
            className="h-14 min-w-0 flex-1 bg-transparent text-base text-ink !outline-none placeholder:text-ink-soft/70"
          />
          <button type="button" onClick={onClose} className="rounded-md p-2 text-ink-soft hover:bg-surface-2 hover:text-ink" aria-label={mushaf("close")}>
            <Icon.X className="h-4 w-4" />
          </button>
        </div>
        <ul ref={list} id="jump-list" role="listbox" aria-label={m("jump")} className="max-h-[50vh] overflow-y-auto p-2">
          {targets.map((x, i) => {
            const [icon, label, detail] = describe(x);
            const I = Icon[icon];
            return (
              <li key={x.href + x.kind} id={`jump-${i}`} role="option" aria-selected={i === index} onMouseMove={() => i !== index && setIndex(i)} onClick={() => choose(x)} className={cx("flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-ink", i === index && "bg-accent-soft/50")}>
                <I className={cx("h-4 w-4 shrink-0", i === index ? "text-accent" : "text-ink-soft")} />
                <span className="min-w-0 flex-1 truncate">{label}</span>
                {detail && <span className={cx("shrink-0 text-ink-soft", x.kind === "surah" ? "arabic text-base" : "text-xs")}>{detail}</span>}
              </li>
            );
          })}
          {!targets.length && <li className="px-3 py-6 text-center text-sm text-ink-soft">{m("jumpNone")}</li>}
        </ul>
      </div>
    </div>
  );
}
