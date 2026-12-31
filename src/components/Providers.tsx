"use client";
import { ServiceWorkerRegistrar } from "@/components/offline/ServiceWorkerRegistrar";
import { prefersReducedMotion } from "@/lib/motion";
import { useEffect, type ReactNode } from "react";
import { AuthProvider } from "@/lib/auth";
import { UserDataProvider } from "@/lib/data/UserDataProvider";
import { ToastProvider } from "./Toast";

/** Feeds the cursor position to [data-spot] cards for their spotlight glow. */
function useSpotlight() {
  useEffect(() => {
    if (window.matchMedia("(hover: none)").matches || prefersReducedMotion()) return;
    let raf = 0;
    let last: PointerEvent | null = null;
    const apply = () => {
      raf = 0;
      const e = last;
      if (!e) return;
      const el = (e.target as Element | null)?.closest?.("[data-spot]") as HTMLElement | null;
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty("--sx", `${e.clientX - r.left}px`);
      el.style.setProperty("--sy", `${e.clientY - r.top}px`);
    };
    const onMove = (e: PointerEvent) => {
      last = e;
      if (!raf) raf = requestAnimationFrame(apply);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(raf);
    };
  }, []);
}

export function Providers({ children }: { children: ReactNode }) {
  useSpotlight();
  return (
    <ToastProvider>
      <AuthProvider>
        <UserDataProvider>
          <ServiceWorkerRegistrar />
          {children}
        </UserDataProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
