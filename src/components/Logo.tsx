import Link from "next/link";
import { cx } from "@/lib/cx";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden fill="none">
      <path d="M20 2l5.2 12.8L38 20l-12.8 5.2L20 38l-5.2-12.8L2 20l12.8-5.2z" stroke="currentColor" strokeWidth="1.3" />
      <path d="M7.3 7.3L20 12.6l12.7-5.3-5.3 12.7 5.3 12.7L20 27.4 7.3 32.7l5.3-12.7z" stroke="currentColor" strokeWidth="1.3" opacity=".55" />
      <circle cx="20" cy="20" r="3.2" fill="currentColor" />
    </svg>
  );
}

export function Logo({ href = "/", className, light }: { href?: string; className?: string; light?: boolean }) {
  return (
    <Link href={href} className={cx("group inline-flex items-center gap-2.5", className)} aria-label="TIBYAN home">
      <LogoMark className={cx("h-7 w-7 transition-transform duration-700 group-hover:rotate-45", light ? "text-gold" : "text-accent")} />
      <span data-brand className={cx("font-display text-[19px] font-medium tracking-[0.2em]", light ? "text-ivory" : "text-ink")}>TIBYAN</span>
    </Link>
  );
}
