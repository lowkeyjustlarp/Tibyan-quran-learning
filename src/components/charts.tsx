"use client";
import { cx } from "./ui";

/** Accessible bar chart: the SVG is decorative, the data is exposed as a visually hidden table. */
export function BarChart({ data, label, unit, height = 140, highlightLast = true }: { data: { label: string; value: number }[]; label: string; unit: string; height?: number; highlightLast?: boolean }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const allZero = data.every((d) => d.value === 0);
  return (
    <figure className="w-full">
      <div className="flex items-end gap-2" style={{ height }} aria-hidden>
        {data.map((d, i) => {
          const h = allZero ? 2 : Math.max(2, (d.value / max) * (height - 24));
          const last = highlightLast && i === data.length - 1;
          return (
            <div key={d.label + i} className="group flex flex-1 flex-col items-center justify-end gap-1.5">
              <span className="text-[10px] font-semibold tabular-nums text-ink-soft opacity-0 transition group-hover:opacity-100">{d.value}</span>
              <div className={cx("w-full max-w-[38px] rounded-t-md transition-all duration-700", last ? "bg-gradient-to-t from-gold-deep to-gold" : "bg-line-strong group-hover:bg-accent/60")} style={{ height: h }} />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-2" aria-hidden>
        {data.map((d, i) => (
          <span key={d.label + i} className="flex-1 truncate text-center text-[10.5px] text-ink-soft">
            {d.label}
          </span>
        ))}
      </div>
      {/* Tables ignore the 1px width of sr-only, so the wrapper hides it. */}
      <div className="sr-only">
        <table>
          <caption>{label}</caption>
          <tbody>
            {data.map((d, i) => (
              <tr key={i}>
                <th scope="row">{d.label}</th>
                <td>
                  {d.value} {unit}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

export function Ring({ value, label, size = 88 }: { value: number; label: string; size?: number }) {
  const r = 36;
  const c = 2 * Math.PI * r;
  const v = Math.min(1, Math.max(0, value));
  return (
    <svg viewBox="0 0 88 88" width={size} height={size} role="img" aria-label={`${label}: ${Math.round(v * 100)}%`}>
      <circle cx="44" cy="44" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="7" />
      <circle cx="44" cy="44" r={r} fill="none" stroke="url(#ringGold)" strokeWidth="7" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v)} transform="rotate(-90 44 44)" style={{ transition: "stroke-dashoffset 1s ease" }} />
      <defs>
        <linearGradient id="ringGold" x1="0" x2="1">
          <stop offset="0" style={{ stopColor: "var(--glow-deep)" }} />
          <stop offset="1" style={{ stopColor: "var(--glow)" }} />
        </linearGradient>
      </defs>
      <text x="44" y="49" textAnchor="middle" className="fill-ink text-[15px] font-bold">
        {Math.round(v * 100)}%
      </text>
    </svg>
  );
}
