"use client";
import { prefersReducedMotion } from "@/lib/motion";
import { useRef, type ReactNode } from "react";
import { cx } from "@/lib/cx";

/** Gentle 3D tilt that follows the pointer, with a soft light glare. Mouse/pen only; off for reduced motion. */
export function Tilt({ children, className, max = 8 }: { children: ReactNode; className?: string; max?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const onMove = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el || e.pointerType === "touch" || prefersReducedMotion()) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `perspective(900px) rotateX(${-y * max}deg) rotateY(${x * max}deg) translateZ(0)`;
    el.style.setProperty("--gx", `${(x + 0.5) * 100}%`);
    el.style.setProperty("--gy", `${(y + 0.5) * 100}%`);
    el.style.setProperty("--go", "1");
  };
  const reset = () => {
    const el = ref.current;
    if (!el) return;
    el.style.transform = "";
    el.style.setProperty("--go", "0");
  };
  return (
    <div ref={ref} onPointerMove={onMove} onPointerLeave={reset} className={cx("tilt relative transition-transform duration-300 ease-out [transform-style:preserve-3d]", className)}>
      {children}
    </div>
  );
}
