"use client";
import { prefersReducedMotion } from "@/lib/motion";
import { useEffect, useRef } from "react";

/** Lightweight 2D-canvas drifting light motes. Off when reduced motion is preferred. */
export function AmbientDust({ className, density = 0.00012, color }: { className?: string; density?: number; color?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || prefersReducedMotion()) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const rgb = color ?? (getComputedStyle(document.documentElement).getPropertyValue("--glow-rgb").trim().split(/\s+/).join(",") || "201,169,97");
    let w = 0;
    let h = 0;
    let motes: { x: number; y: number; r: number; v: number; a: number; p: number }[] = [];
    const dpr = Math.min(window.devicePixelRatio, 2);
    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(w * h * density);
      motes = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, r: 0.4 + Math.random() * 1.8, v: 0.08 + Math.random() * 0.35, a: 0.15 + Math.random() * 0.6, p: Math.random() * 6.28 }));
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    let raf = 0;
    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      for (const m of motes) {
        m.y -= m.v;
        m.x += Math.sin(t / 2400 + m.p) * 0.15;
        if (m.y < -4) {
          m.y = h + 4;
          m.x = Math.random() * w;
        }
        const twinkle = 0.55 + 0.45 * Math.sin(t / 900 + m.p);
        ctx.beginPath();
        ctx.fillStyle = `rgba(${rgb},${m.a * twinkle})`;
        ctx.shadowColor = `rgba(${rgb},0.8)`;
        ctx.shadowBlur = m.r * 4;
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [density, color]);
  return <canvas ref={ref} className={className} aria-hidden />;
}
