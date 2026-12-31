"use client";
import { PALETTES, type Palette } from "@/lib/theme";
import { cx } from "@/lib/cx";
import { Icon } from "./icons";
import { useMessages } from "@/lib/useMessages";
import { themeMessages } from "@/messages/themes";

const GROUPS = ["heritage", "modern"] as const;

export function PalettePicker({ value, onChange, compact }: { value: Palette; onChange: (p: Palette) => void; compact?: boolean }) {
  const m = useMessages(themeMessages);
  return (
    <div className="space-y-3">
      {GROUPS.map((g) => (
        <div key={g}>
          <p className={cx("mb-1.5 font-semibold text-ink-soft", compact ? "text-[10px] uppercase tracking-wider" : "text-xs")}>{m(`group_${g}`)}</p>
          <PaletteGrid value={value} onChange={onChange} compact={compact} items={PALETTES.filter((p) => p.group === g)} label={m("groupThemes", { group: m(`group_${g}`) })} />
        </div>
      ))}
    </div>
  );
}

function PaletteGrid({ value, onChange, compact, items, label }: { value: Palette; onChange: (p: Palette) => void; compact?: boolean; items: typeof PALETTES; label: string }) {
  const m = useMessages(themeMessages);
  const nameOf = (p: (typeof PALETTES)[number]) => m(`name_${p.id}`);
  const descOf = (p: (typeof PALETTES)[number]) => m(`desc_${p.id}`);
  return (
    <div role="radiogroup" aria-label={label} className={cx("grid gap-2", compact ? "grid-cols-4" : "grid-cols-2 sm:grid-cols-4")}>
      {items.map((p) => (
        <button
          key={p.id}
          type="button"
          role="radio"
          aria-checked={value === p.id}
          aria-label={`${nameOf(p)}: ${descOf(p)}`}
          title={nameOf(p)}
          onClick={() => onChange(p.id)}
          className={cx(
            "group relative overflow-hidden rounded-xl border text-start transition duration-300",
            value === p.id ? "border-accent ring-2 ring-accent/40" : "border-line hover:-translate-y-0.5 hover:border-line-strong",
          )}
        >
          <span className={cx("relative block", compact ? "h-9" : "h-16")} style={{ background: `radial-gradient(circle at 70% 30%, ${p.swatch[1]}55, transparent 55%), linear-gradient(135deg, ${p.swatch[0]}, #000)` }}>
            <svg viewBox="0 0 40 40" className={cx("absolute end-2 top-1/2 -translate-y-1/2 transition-transform duration-700 group-hover:rotate-45", compact ? "h-5 w-5" : "h-8 w-8")} fill="none" stroke={p.swatch[1]} strokeWidth="1.5" aria-hidden>
              <path d="M20 3l4.9 11.1L36 20l-11.1 4.9L20 37l-4.9-12.1L4 20l11.1-5.9z" />
            </svg>
            {value === p.id && (
              <span className="absolute start-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-white/90 text-black" aria-hidden>
                <Icon.Check className="h-3 w-3" />
              </span>
            )}
          </span>
          {!compact && (
            <span className="block bg-surface px-3 py-2">
              <span className="block text-sm font-semibold text-ink">{nameOf(p)}</span>
              <span className="block truncate text-[11px] text-ink-soft">{descOf(p)}</span>
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
