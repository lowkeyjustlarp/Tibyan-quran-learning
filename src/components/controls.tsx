"use client";
/**
 * Cinematic, theme-aware form controls. They keep native semantics where
 * possible (real <input>s behind the visuals) and full keyboard support.
 */
import {
  Children,
  Fragment,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type InputHTMLAttributes,
  type ReactElement,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";
import { cx } from "@/lib/cx";

/* ─── Shared field look ─────────────────────────────────────────────────── */
export const fieldBase =
  "cine-field w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink placeholder:text-ink-soft/70 transition duration-300 focus:border-accent focus:outline-none";

/* ─── Select (custom listbox, drop-in for <select>) ─────────────────────── */
interface Opt {
  value: string;
  label: ReactNode;
  text: string;
  disabled: boolean;
}

const textOf = (n: ReactNode): string => {
  if (n == null || typeof n === "boolean") return "";
  if (typeof n === "string" || typeof n === "number") return String(n);
  if (Array.isArray(n)) return n.map(textOf).join("");
  if (isValidElement(n)) return textOf((n.props as { children?: ReactNode }).children);
  return "";
};

function collectOptions(children: ReactNode, out: Opt[] = []): Opt[] {
  Children.forEach(children, (c) => {
    if (!isValidElement(c)) return;
    const el = c as ReactElement<{ value?: string | number; children?: ReactNode; disabled?: boolean }>;
    if (el.type === Fragment) collectOptions(el.props.children, out);
    else if (el.type === "option") {
      const text = textOf(el.props.children);
      out.push({ value: String(el.props.value ?? text), label: el.props.children, text, disabled: !!el.props.disabled });
    }
  });
  return out;
}

type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, "size"> & { size?: "sm" | "md" };

/**
 * Animated dropdown that accepts the same props and <option> children as a
 * native <select>; onChange receives an event-like object with target.value.
 */
export function Select({ value, onChange, children, id, className, disabled, size = "md", "aria-label": ariaLabel, "aria-labelledby": ariaLabelledBy }: SelectProps) {
  const options = collectOptions(children);
  const current = String(value ?? "");
  const selectedIndex = Math.max(0, options.findIndex((o) => o.value === current));
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(selectedIndex);
  const [pos, setPos] = useState<CSSProperties>({});
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const autoId = useId();
  const triggerId = id ?? `sel-${autoId}`;
  const listId = `${triggerId}-list`;

  const place = useCallback(() => {
    const t = trigger.current;
    if (!t) return;
    const r = t.getBoundingClientRect();
    const rtl = getComputedStyle(t).direction === "rtl";
    const below = window.innerHeight - r.bottom;
    const up = below < 260 && r.top > below;
    const maxH = Math.max(160, Math.min(320, (up ? r.top : below) - 16));
    setPos({
      position: "fixed",
      minWidth: Math.max(r.width, 180),
      maxWidth: Math.max(r.width, Math.min(420, window.innerWidth - 16)),
      maxHeight: maxH,
      ...(up ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 }),
      ...(rtl ? { right: Math.max(8, document.documentElement.clientWidth - r.right) } : { left: Math.max(8, Math.min(r.left, document.documentElement.clientWidth - 188)) }),
      transformOrigin: up ? "bottom" : "top",
    });
  }, []);

  const openList = () => {
    if (disabled) return;
    setActive(selectedIndex);
    place();
    setOpen(true);
  };
  const close = (focus = true) => {
    setOpen(false);
    if (focus) trigger.current?.focus();
  };
  const choose = (i: number) => {
    const o = options[i];
    if (!o || o.disabled) return;
    if (o.value !== current) onChange?.({ target: { value: o.value }, currentTarget: { value: o.value } } as unknown as ChangeEvent<HTMLSelectElement>);
    close();
  };
  const move = (delta: number) => {
    let i = active;
    for (let k = 0; k < options.length; k++) {
      i = (i + delta + options.length) % options.length;
      if (!options[i].disabled) break;
    }
    setActive(i);
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!trigger.current?.contains(t) && !list.current?.contains(t)) close(false);
    };
    const onMove = () => place();
    document.addEventListener("mousedown", onDown);
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
    };
  }, [open, place]);

  useEffect(() => {
    if (open) list.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const onKey = (e: React.KeyboardEvent) => {
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openList();
      }
      return;
    }
    const handled: Record<string, () => void> = {
      ArrowDown: () => move(1),
      ArrowUp: () => move(-1),
      Home: () => setActive(0),
      End: () => setActive(options.length - 1),
      Enter: () => choose(active),
      " ": () => choose(active),
      Escape: () => close(),
    };
    if (handled[e.key]) {
      e.preventDefault();
      handled[e.key]();
    } else if (e.key === "Tab") close(false);
    else if (e.key.length === 1) {
      const now = Date.now();
      typed.current = { text: (now - typed.current.at < 700 ? typed.current.text : "") + e.key.toLowerCase(), at: now };
      const i = options.findIndex((o) => o.text.toLowerCase().startsWith(typed.current.text));
      if (i >= 0) setActive(i);
    }
  };

  const sel = options[selectedIndex];
  return (
    <>
      <button
        ref={trigger}
        id={triggerId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        disabled={disabled}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onKey}
        className={cx(
          fieldBase,
          "cine-select group relative flex cursor-pointer items-center gap-2 text-start disabled:cursor-not-allowed disabled:opacity-50",
          size === "sm" ? "h-8 pe-7 text-xs" : "h-10 pe-9",
          open && "is-open border-accent",
          className,
        )}
      >
        <span className="min-w-0 flex-1 truncate">{sel?.label ?? ""}</span>
        <svg viewBox="0 0 20 20" className={cx("pointer-events-none absolute end-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft transition-transform duration-300", open && "rotate-180 text-accent")} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <path d="M5 8l5 5 5-5" />
        </svg>
      </button>
      {open &&
        createPortal(
          <ul ref={list} id={listId} role="listbox" aria-labelledby={triggerId} tabIndex={-1} style={pos} className="cine-dropdown z-[120] overflow-y-auto rounded-xl border border-line bg-surface/95 p-1.5 shadow-2xl backdrop-blur-xl">
            {options.map((o, i) => (
              <li
                key={o.value + i}
                id={`${listId}-${i}`}
                data-i={i}
                role="option"
                aria-selected={i === selectedIndex}
                aria-disabled={o.disabled || undefined}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(i)}
                style={{ animationDelay: `${Math.min(i, 12) * 18}ms` }}
                className={cx(
                  "cine-option relative flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors",
                  i === active ? "bg-accent-soft text-ink" : "text-ink-soft",
                  i === selectedIndex && "font-semibold text-ink",
                  o.disabled && "cursor-not-allowed opacity-40",
                )}
              >
                <span className={cx("absolute inset-y-1.5 start-0 w-[3px] rounded-full bg-accent transition-opacity", i === active ? "opacity-100" : "opacity-0")} aria-hidden />
                <span className="min-w-0 flex-1 truncate">{o.label}</span>
                {i === selectedIndex && (
                  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-accent" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                    <path d="M12 3l2.4 5.6L20 11l-5.6 2.4L12 19l-2.4-5.6L4 11l5.6-2.4z" fill="currentColor" fillOpacity=".25" />
                  </svg>
                )}
              </li>
            ))}
          </ul>,
          document.body,
        )}
    </>
  );
}

/* ─── Switch ────────────────────────────────────────────────────────────── */
export function Switch({
  checked,
  onChange,
  label,
  description,
  id,
  disabled,
  className,
  "aria-label": ariaLabel,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label?: ReactNode;
  description?: ReactNode;
  id?: string;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
}) {
  return (
    <label className={cx("group inline-flex cursor-pointer items-start gap-3", disabled && "cursor-not-allowed opacity-50", className)}>
      <input id={id} type="checkbox" role="switch" className="peer sr-only" checked={checked} disabled={disabled} aria-label={ariaLabel} onChange={(e) => onChange(e.target.checked)} />
      <span className={cx("cine-switch relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-all duration-300 peer-focus-visible:ring-2 peer-focus-visible:ring-accent/50", checked ? "is-on border-transparent" : "border-line-strong bg-surface-2")} aria-hidden>
        <span className={cx("cine-switch-thumb absolute top-1/2 flex h-[18px] w-[18px] -translate-y-1/2 items-center justify-center rounded-full bg-white shadow-md", checked ? "start-[22px]" : "start-[2px]")}>
          <svg viewBox="0 0 24 24" className={cx("h-3 w-3 transition-all duration-500", checked ? "rotate-180 text-gold-deep opacity-100" : "rotate-0 text-ink-soft/50 opacity-70")} fill="currentColor" aria-hidden>
            <path d="M12 3l2.4 5.6L20 11l-5.6 2.4L12 19l-2.4-5.6L4 11l5.6-2.4z" />
          </svg>
        </span>
      </span>
      {(label || description) && (
        <span className="min-w-0">
          {label && <span className="block text-sm font-semibold text-ink">{label}</span>}
          {description && <span className="mt-0.5 block text-xs leading-relaxed text-ink-soft">{description}</span>}
        </span>
      )}
    </label>
  );
}

/* ─── Checkbox ──────────────────────────────────────────────────────────── */
export function Checkbox({
  checked,
  onChange,
  children,
  className,
  disabled,
  "aria-label": ariaLabel,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  children?: ReactNode;
  className?: string;
  disabled?: boolean;
  "aria-label"?: string;
}) {
  return (
    <label className={cx("group inline-flex cursor-pointer items-start gap-2.5", disabled && "cursor-not-allowed opacity-50", className)}>
      <input type="checkbox" className="peer sr-only" checked={checked} disabled={disabled} aria-label={ariaLabel} onChange={(e) => onChange(e.target.checked)} />
      <span
        className={cx(
          "cine-check mt-[1px] flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[6px] border transition-all duration-300 peer-focus-visible:ring-2 peer-focus-visible:ring-accent/50 group-hover:border-accent",
          checked ? "is-on border-transparent" : "border-line-strong bg-surface",
        )}
        aria-hidden
      >
        <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3.5 8.5l3 3 6-7" pathLength={1} className="cine-check-path" />
        </svg>
      </span>
      {children && <span className="min-w-0 text-sm leading-snug">{children}</span>}
    </label>
  );
}

/* ─── Slider ────────────────────────────────────────────────────────────── */
export function Slider({
  value,
  min,
  max,
  step = 1,
  onChange,
  id,
  className,
  format,
  "aria-label": ariaLabel,
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  id?: string;
  className?: string;
  format?: (v: number) => string;
  "aria-label"?: string;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className={cx("cine-slider group relative pt-6", className)} style={{ ["--fill" as string]: `${pct}%` }}>
      <span className="cine-slider-bubble pointer-events-none absolute top-0 -translate-x-1/2 rounded-md bg-primary px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-on-primary shadow" style={{ insetInlineStart: `calc(${pct}% + ${(0.5 - pct / 100) * 18}px)` }} aria-hidden>
        {format ? format(value) : value}
      </span>
      <input id={id} type="range" min={min} max={max} step={step} value={value} aria-label={ariaLabel} aria-valuetext={format ? format(value) : undefined} onChange={(e) => onChange(Number(e.target.value))} className="cine-range w-full" />
    </div>
  );
}

/* ─── Number field with steppers ────────────────────────────────────────── */
function setNativeValue(el: HTMLInputElement, v: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  setter?.call(el, v);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

export function NumberField({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) {
  const local = useRef<HTMLInputElement | null>(null);
  const step = (dir: 1 | -1) => {
    const el = local.current;
    if (!el || el.disabled) return;
    const s = Number(el.step) || 1;
    const min = el.min !== "" ? Number(el.min) : -Infinity;
    const max = el.max !== "" ? Number(el.max) : Infinity;
    const cur = el.value === "" ? (dir > 0 ? min - s : min) : Number(el.value);
    const next = Math.min(max, Math.max(min === -Infinity ? cur + dir * s : min, cur + dir * s));
    setNativeValue(el, String(next));
  };
  const btn = "flex h-full w-7 shrink-0 items-center justify-center text-ink-soft transition hover:bg-accent-soft hover:text-accent disabled:opacity-40";
  return (
    <div className={cx("cine-number group relative flex h-10 items-stretch overflow-hidden rounded-lg border border-line-strong bg-surface transition duration-300 focus-within:border-accent", className)}>
      <button type="button" tabIndex={-1} className={cx(btn, "border-e border-line")} onClick={() => step(-1)} disabled={p.disabled} aria-hidden>
        <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="M5 10h10" />
        </svg>
      </button>
      <input
        {...p}
        type="number"
        ref={local}
        className="min-w-0 flex-1 bg-transparent px-2 text-center text-sm tabular-nums text-ink focus:outline-none"
      />
      <button type="button" tabIndex={-1} className={cx(btn, "border-s border-line")} onClick={() => step(1)} disabled={p.disabled} aria-hidden>
        <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="M5 10h10M10 5v10" />
        </svg>
      </button>
    </div>
  );
}

/* ─── Sliding highlight for tab-like groups ─────────────────────────────── */
function placeIndicator(c: HTMLElement | null, ind: HTMLElement | null, selector: string) {
  if (!c || !ind) return;
  const el = c.querySelector<HTMLElement>(selector);
  if (!el) {
    ind.style.opacity = "0";
    return;
  }
  ind.style.opacity = "1";
  ind.style.transform = `translate(${el.offsetLeft}px, ${el.offsetTop}px)`;
  ind.style.width = `${el.offsetWidth}px`;
  ind.style.height = `${el.offsetHeight}px`;
}

/**
 * Returns refs for a container and an absolutely-positioned indicator; the
 * indicator glides under the container's active item (matched by `selector`)
 * whenever `key` changes or the container resizes. Writes styles directly.
 */
export function useSlidingIndicator<C extends HTMLElement, I extends HTMLElement>(selector: string, key: unknown) {
  const container = useRef<C>(null);
  const indicator = useRef<I>(null);
  useLayoutEffect(() => {
    placeIndicator(container.current, indicator.current, selector);
  }, [selector, key]);
  useEffect(() => {
    const c = container.current;
    if (!c) return;
    const ro = new ResizeObserver(() => placeIndicator(c, indicator.current, selector));
    ro.observe(c);
    return () => ro.disconnect();
  }, [selector]);
  return { container, indicator };
}
