"use client";
import { Select as CSelect } from "./controls";
import { useEffect, useRef, useState } from "react";
import { useUserData } from "@/lib/data/UserDataProvider";
import { TEXT_TONES, type Preferences } from "@/lib/data/types";
import { Icon } from "./icons";
import { PalettePicker } from "./PalettePicker";
import { TONE_LABELS, translate } from "@/lib/i18n";
import { Segmented, cx } from "./ui";
import { useMessages } from "@/lib/useMessages";
import { shellMessages } from "@/messages/shell";

/** Theme menu: light / dark / system plus colour palettes. */
export function ThemeToggle({ className, align = "right" }: { className?: string; align?: "left" | "right" }) {
  const { prefs, updatePrefs } = useUserData();
  const m = useMessages(shellMessages);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const save = (p: Partial<Preferences>) => updatePrefs(p).catch(() => {});
  return (
    <div ref={box} className={cx("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-soft transition hover:bg-surface-2 hover:text-ink"
        aria-label={m("themeMenu")}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <Icon.Sparkle className="h-[18px] w-[18px]" />
      </button>
      {open && (
        <div role="dialog" aria-label={m("themeMenu")} className={cx("toast-in absolute z-[60] max-h-[min(80vh,620px)] w-[290px] overflow-y-auto rounded-2xl border border-line bg-surface p-4 shadow-2xl", align === "right" ? "end-0 top-11" : "bottom-11 start-0")}>
          <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-accent">{m("appearance")}</p>
          <Segmented<Preferences["theme"]>
            label={m("lightOrDark")}
            size="sm"
            value={prefs.theme}
            onChange={(v) => save({ theme: v })}
            options={[
              { value: "light", label: <span className="inline-flex items-center gap-1"><Icon.Sun className="h-3.5 w-3.5" /> {m("light")}</span> },
              { value: "dark", label: <span className="inline-flex items-center gap-1"><Icon.Moon className="h-3.5 w-3.5" /> {m("dark")}</span> },
              { value: "system", label: m("auto") },
            ]}
          />
          <p className="mb-2 mt-4 text-[11px] font-bold uppercase tracking-[0.18em] text-accent">{m("palette")}</p>
          <PalettePicker compact value={prefs.palette} onChange={(p) => save({ palette: p })} />
          <p className="mb-2 mt-4 text-[11px] font-bold uppercase tracking-[0.18em] text-accent">{m("textStyle")}</p>
          <CSelect size="sm" aria-label={m("textStyle")} value={prefs.tone} onChange={(e) => save({ tone: e.target.value as Preferences["tone"] })}>
            {TEXT_TONES.map((v) => (
              <option key={v} value={v}>
                {TONE_LABELS[prefs.uiLang][v]}
              </option>
            ))}
          </CSelect>
          <p className="mt-2 text-[11px] italic text-ink-soft">“{translate(prefs.uiLang, "tone.sample", prefs.tone)}”</p>
          <p className="mt-3 text-[11px] text-ink-soft">{m("savedProfile")}</p>
        </div>
      )}
    </div>
  );
}
