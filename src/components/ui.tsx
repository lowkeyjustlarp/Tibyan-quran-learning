"use client";
import Link from "next/link";
import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import { NumberField, Select as CineSelect, fieldBase, useSlidingIndicator } from "./controls";

import { cx } from "@/lib/cx";
import { useMessages } from "@/lib/useMessages";
import { uiMessages } from "@/messages/ui";
export { cx };

type Variant = "primary" | "secondary" | "ghost" | "danger" | "gold";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary: "bg-primary text-on-primary hover:bg-primary-hover shadow-sm",
  secondary: "border border-line-strong bg-surface text-ink hover:border-accent hover:bg-surface-2",
  ghost: "text-ink-soft hover:text-ink hover:bg-surface-2",
  danger: "border border-danger/40 text-danger hover:bg-danger hover:text-white",
  gold: "bg-gold text-forest-950 hover:bg-[var(--glow-hover)] shadow-[0_8px_30px_-10px_rgb(var(--glow-rgb)/0.7)]",
};
const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-[13px] gap-1.5",
  md: "h-10 px-4 text-sm gap-2",
  lg: "h-12 px-6 text-[15px] gap-2.5",
};

export const buttonClass = (variant: Variant = "primary", size: Size = "md", extra?: string) =>
  cx(
    "btn-fx relative isolate inline-flex select-none items-center justify-center overflow-hidden whitespace-nowrap rounded-lg font-semibold tracking-[0.01em] transition-all duration-200 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45",
    variants[variant],
    sizes[size],
    extra,
  );

export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }>(
  function Button({ variant = "primary", size = "md", className, type = "button", ...props }, ref) {
    return <button ref={ref} type={type} className={buttonClass(variant, size, className)} {...props} />;
  },
);

export function LinkButton({ href, variant = "primary", size = "md", className, children, ...rest }: { href: string; variant?: Variant; size?: Size; className?: string; children: ReactNode; "aria-label"?: string }) {
  return (
    <Link href={href} className={buttonClass(variant, size, className)} {...rest}>
      {children}
    </Link>
  );
}

export function Card({ className, children, as: As = "section", ...rest }: { className?: string; children: ReactNode; as?: "section" | "div" | "article" | "li"; "aria-label"?: string; "aria-labelledby"?: string }) {
  return (
    <As data-spot className={cx("rounded-2xl border border-line bg-surface p-5 shadow-soft md:p-6", className)} {...rest}>
      {children}
    </As>
  );
}

export function SectionTitle({ eyebrow, title, action, id }: { eyebrow?: string; title: ReactNode; action?: ReactNode; id?: string }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <div>
        {eyebrow && <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.18em] text-accent">{eyebrow}</p>}
        <h2 id={id} className="font-display text-xl font-medium tracking-tight text-ink md:text-[22px]">
          {title}
        </h2>
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: string; title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="max-w-2xl">
        {eyebrow && <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.22em] text-accent">{eyebrow}</p>}
        <h1 className="font-display text-3xl font-normal tracking-tight text-ink md:text-[40px] md:leading-[1.1]">{title}</h1>
        {description && <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

const badgeTones = {
  neutral: "border-line bg-surface-2 text-ink-soft",
  gold: "border-accent/40 bg-accent-soft text-accent",
  green: "border-emerald-700/25 bg-emerald-700/10 text-emerald-800 dark:text-emerald-300",
  red: "border-danger/30 bg-danger/10 text-danger",
  blue: "border-sky-700/25 bg-sky-700/10 text-sky-800 dark:text-sky-300",
};

export function Badge({ tone = "neutral", children, className }: { tone?: keyof typeof badgeTones; children: ReactNode; className?: string }) {
  return <span className={cx("inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold", badgeTones[tone], className)}>{children}</span>;
}

export function Field({ label, hint, error, children, htmlFor }: { label: string; hint?: string; error?: string | null; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-[13px] font-semibold text-ink">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-ink-soft">{hint}</p>}
      {error && (
        <p className="text-xs font-medium text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

const inputBase = fieldBase;

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...p }, ref) {
  // Number fields get custom −/+ steppers.
  if (p.type === "number") return <NumberField className={className} {...p} />;
  return <input ref={ref} className={cx(inputBase, "h-10", className)} {...p} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...p }, ref) {
  return <textarea ref={ref} className={cx(inputBase, "py-2.5 leading-relaxed", className)} {...p} />;
});

/** Custom animated dropdown; same props and <option> children as a native <select>. */
export const Select = CineSelect;

export function Segmented<T extends string | number>({ value, onChange, options, label, size = "md" }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; label: string; size?: "sm" | "md" }) {
  const { container: box, indicator: pill } = useSlidingIndicator<HTMLDivElement, HTMLSpanElement>('[aria-checked="true"]', value);
  const idx = options.findIndex((o) => o.value === value);
  return (
    <div
      ref={box}
      role="radiogroup"
      aria-label={label}
      className="relative inline-flex flex-wrap gap-1 rounded-xl border border-line bg-surface-2 p-1"
      onKeyDown={(e) => {
        const next = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
        if (!next || idx < 0) return;
        e.preventDefault();
        const rtl = getComputedStyle(e.currentTarget).direction === "rtl" && (e.key === "ArrowRight" || e.key === "ArrowLeft");
        const n = (idx + (rtl ? -next : next) + options.length) % options.length;
        onChange(options[n].value);
        requestAnimationFrame(() => box.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus());
      }}
    >
      <span ref={pill} className="seg-pill pointer-events-none absolute left-0 top-0 rounded-lg bg-surface shadow-sm ring-1 ring-line-strong" aria-hidden />
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          tabIndex={value === o.value || (idx < 0 && o === options[0]) ? 0 : -1}
          onClick={() => onChange(o.value)}
          className={cx(
            "relative z-[1] rounded-lg font-semibold transition-colors duration-300",
            size === "sm" ? "px-2.5 py-1 text-xs" : "px-3.5 py-1.5 text-[13px]",
            value === o.value ? "text-ink" : "text-ink-soft hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function ProgressBar({ value, max = 1, label, className }: { value: number; max?: number; label: string; className?: string }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} className={cx("h-1.5 w-full overflow-hidden rounded-full bg-surface-2", className)}>
      <div className="progress-fill relative h-full overflow-hidden rounded-full bg-gradient-to-r from-gold-deep to-gold transition-[width] duration-700" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Spinner({ label }: { label?: string }) {
  const m = useMessages(uiMessages);
  return (
    <span role="status" className="inline-flex items-center gap-2 text-sm text-ink-soft">
      <svg viewBox="0 0 24 24" className="h-4 w-4 animate-spin text-accent [animation-duration:1.6s]" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
        <path d="M12 2.5l2.8 6.7 6.7 2.8-6.7 2.8L12 21.5l-2.8-6.7L2.5 12l6.7-2.8z" strokeOpacity=".9" />
      </svg>
      {label ?? m("loading")}
    </span>
  );
}

export function EmptyState({ title, children, action, icon }: { title: string; children?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line-strong px-6 py-10 text-center">
      <div className="mb-3 text-accent" aria-hidden>
        {icon ?? <StarIcon className="h-8 w-8" />}
      </div>
      <p className="font-display text-lg text-ink">{title}</p>
      {children && <div className="mt-1 max-w-md text-sm leading-relaxed text-ink-soft">{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Notice({ tone = "info", title, children }: { tone?: "info" | "warn" | "error"; title?: string; children: ReactNode }) {
  const t = {
    info: "border-line-strong bg-surface-2/60",
    warn: "border-accent/40 bg-accent-soft/50",
    error: "border-danger/40 bg-danger/5",
  }[tone];
  return (
    <div className={cx("rounded-xl border px-4 py-3 text-sm leading-relaxed text-ink", t)} role={tone === "error" ? "alert" : undefined}>
      {title && <p className="mb-0.5 font-semibold">{title}</p>}
      <div className="text-ink-soft">{children}</div>
    </div>
  );
}

/** Small label naming where a piece of content came from. */
export function SourceTag({ kind, children }: { kind: "scripture" | "translation" | "tafsir" | "words" | "ai" | "audio" | "user"; children: ReactNode }) {
  const m = useMessages(uiMessages);
  const label = m(`src_${kind}`);
  const tone = kind === "ai" ? "text-sky-700 dark:text-sky-300 border-sky-700/30" : kind === "scripture" ? "text-accent border-accent/40" : "text-ink-soft border-line-strong";
  return (
    <p className={cx("inline-flex flex-wrap items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px]", tone)}>
      <span className="font-bold uppercase tracking-wider">{label}</span>
      <span className="opacity-80">· {children}</span>
    </p>
  );
}

export function StarIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden>
      <path d="M12 2.5l2.8 6.7 6.7 2.8-6.7 2.8L12 21.5l-2.8-6.7L2.5 12l6.7-2.8z" />
      <path d="M5.3 5.3L12 8.1l6.7-2.8-2.8 6.7 2.8 6.7L12 15.9l-6.7 2.8 2.8-6.7z" opacity=".55" />
    </svg>
  );
}

export function Dialog({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode }) {
  const m = useMessages(uiMessages);
  if (!open) return null;
  return (
    <div className="overlay-in fixed inset-0 z-[70] flex items-end justify-center bg-black/55 p-4 backdrop-blur-md sm:items-center [perspective:1200px]" onMouseDown={(e) => e.target === e.currentTarget && onClose()} onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className="dialog-in relative w-full max-w-lg overflow-hidden rounded-2xl border border-line bg-surface p-6 shadow-2xl">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold to-transparent opacity-70" aria-hidden />
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="font-display text-xl text-ink">{title}</h2>
          <button onClick={onClose} className="rounded-md p-1 text-ink-soft hover:bg-surface-2 hover:text-ink" aria-label={m("closeDialog")} autoFocus>
            <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
              <path d="M5 5l10 10M15 5L5 15" />
            </svg>
          </button>
        </div>
        {children}
        {footer && <div className="mt-6 flex justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}

/** Placeholder block while content loads (static shimmer-free tint; no motion cost). */
export function Skeleton({ className }: { className?: string }) {
  return <span className={cx("skeleton block rounded-md bg-surface-2", className)} aria-hidden />;
}

/** Ayah-shaped loading placeholder with an accessible status label. */
export function AyahSkeleton({ lines = 2, label }: { lines?: number; label?: string }) {
  const m = useMessages(uiMessages);
  return (
    <div role="status" aria-label={label ?? m("loading")} className="space-y-4 rounded-2xl border border-line bg-surface p-5">
      <div className="flex items-center justify-between">
        <Skeleton className="h-9 w-9 rounded-full" />
        <Skeleton className="h-8 w-20" />
      </div>
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="ms-auto h-7 w-[85%]" />
          <Skeleton className="h-3 w-[60%]" />
        </div>
      ))}
      <span className="sr-only">{label ?? m("loading")}</span>
    </div>
  );
}
