"use client";
import { prefersReducedMotion } from "@/lib/motion";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useMessages } from "@/lib/useMessages";
import { landingMessages } from "@/messages/landing";

export interface RingItem {
  number: number;
  nameArabic: string;
  transliteration: string;
  translation: string;
  ayahCount: number;
}

/**
 * A slowly turning 3D ring of surah cards (CSS 3D, no WebGL). Drag or use the
 * arrow buttons to turn it; hovering or focusing pauses it. Static when the
 * visitor prefers reduced motion.
 */
export function SurahRing({ items }: { items: RingItem[] }) {
  const t = useMessages(landingMessages);
  const ringRef = useRef<HTMLUListElement>(null);
  const state = useRef({ angle: 0, velocity: 0, paused: false, dragging: false, lastX: 0 });
  const [cardW, setCardW] = useState(150);
  const radius = Math.round(((cardW + 18) * items.length) / (2 * Math.PI));
  const step = 360 / items.length;

  useEffect(() => {
    const fit = () => setCardW(window.innerWidth < 640 ? 112 : 150);
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  useEffect(() => {
    const reduced = prefersReducedMotion();
    let raf = 0;
    let last = performance.now();
    // Only animate while the ring is on screen.
    let visible = false;
    const tick = (now: number) => {
      if (!visible) {
        raf = 0;
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = state.current;
      if (!s.dragging) {
        s.angle += s.velocity * dt * 60;
        s.velocity *= 0.94;
        if (!s.paused && !reduced && Math.abs(s.velocity) < 0.05) s.angle -= 4 * dt;
      }
      if (ringRef.current) ringRef.current.style.transform = `translateZ(${-radius}px) rotateX(-7deg) rotateY(${s.angle}deg)`;
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    });
    const target = ringRef.current?.parentElement;
    if (target) io.observe(target);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [radius]);

  const nudge = (dir: number) => {
    state.current.velocity = 0;
    state.current.angle += dir * step;
  };
  const focusCard = (i: number) => {
    state.current.paused = true;
    state.current.velocity = 0;
    state.current.angle = -i * step;
  };

  return (
    <div className="relative">
      <div
        className="relative h-[380px] cursor-grab select-none overflow-hidden [perspective:1400px] active:cursor-grabbing md:h-[430px]"
        onPointerEnter={() => (state.current.paused = true)}
        onPointerLeave={() => {
          state.current.paused = false;
          state.current.dragging = false;
        }}
        onPointerDown={(e) => {
          state.current.dragging = true;
          state.current.lastX = e.clientX;
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const s = state.current;
          if (!s.dragging) return;
          const dx = e.clientX - s.lastX;
          s.lastX = e.clientX;
          s.angle += dx * 0.12;
          s.velocity = dx * 0.12;
        }}
        onPointerUp={() => (state.current.dragging = false)}
      >
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-1/5 bg-gradient-to-r from-forest-950 to-transparent" aria-hidden />
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-1/5 bg-gradient-to-l from-forest-950 to-transparent" aria-hidden />
        <ul ref={ringRef} className="absolute left-1/2 top-1/2 [transform-style:preserve-3d]" style={{ transform: `translateZ(${-radius}px)` }}>
          {items.map((s, i) => (
            <li
              key={s.number}
              className="absolute [backface-visibility:hidden] [transform-style:preserve-3d]"
              style={{ width: cardW, height: cardW * 1.45, left: -cardW / 2, top: (-cardW * 1.45) / 2, transform: `rotateY(${i * step}deg) translateZ(${radius}px)` }}
            >
              <Link
                href={`/quran/${s.number}`}
                draggable={false}
                onFocus={() => focusCard(i)}
                className="group flex h-full flex-col [backface-visibility:hidden] items-center justify-between rounded-2xl border border-gold/25 bg-gradient-to-b from-forest-800/90 to-forest-950/95 p-3 text-center shadow-[0_30px_60px_-30px_rgba(0,0,0,0.9)] transition duration-300 hover:-translate-y-2 hover:border-gold/70 hover:shadow-[0_30px_80px_-20px_rgb(var(--glow-rgb)/0.35)]"
              >
                <span className="font-display text-xs italic text-gold/70">{s.number}</span>
                <span className="arabic text-[26px] leading-tight text-gold transition group-hover:[text-shadow:0_0_24px_rgb(var(--glow-rgb)/0.7)] md:text-[30px]" lang="ar">
                  {s.nameArabic.replace(/^سُورَةُ\s*/, "")}
                </span>
                <span>
                  <span className="block truncate text-[12px] font-semibold text-ivory">{s.transliteration}</span>
                  <span className="block truncate text-[10.5px] text-ivory/50">
                    {s.translation} · {s.ayahCount}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-6 flex items-center justify-center gap-3">
        <button onClick={() => nudge(1)} className="h-10 w-10 rounded-full border border-gold/30 text-gold transition hover:bg-gold hover:text-forest-950" aria-label={t("ringLeft")}>
          ←
        </button>
        <span className="text-[11px] uppercase tracking-[0.3em] text-ivory/40">{t("ringDrag")}</span>
        <button onClick={() => nudge(-1)} className="h-10 w-10 rounded-full border border-gold/30 text-gold transition hover:bg-gold hover:text-forest-950" aria-label={t("ringRight")}>
          →
        </button>
      </div>
    </div>
  );
}
