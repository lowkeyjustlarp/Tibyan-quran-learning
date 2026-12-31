"use client";
import type { ReactNode } from "react";
import { Logo } from "@/components/Logo";
import { GeometricStar } from "@/components/landing/GeometricStar";
import { useMessages } from "@/lib/useMessages";
import { authMessages } from "@/messages/auth";

export function AuthFrame({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  const t = useMessages(authMessages);
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <div className="grain relative hidden overflow-hidden bg-forest-950 text-ivory lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="pointer-events-none absolute -start-40 top-1/2 h-[900px] w-[900px] -translate-y-1/2 text-gold opacity-30" aria-hidden>
          <GeometricStar className="animate-slow-spin h-full w-full" />
        </div>
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_30%_40%,rgb(var(--glow-rgb)/0.18),transparent_60%)]" aria-hidden />
        <Logo light className="relative" />
        <div className="relative max-w-md">
          <p className="font-display text-4xl font-light leading-tight">
            {t("frameLine1")}
            <br />
            <span className="italic text-gold">{t("frameLine2")}</span>
          </p>
          <p className="mt-5 text-sm leading-relaxed text-ivory/60">{t("frameBody")}</p>
        </div>
      </div>
      <main id="main" className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          <h1 className="font-display text-3xl font-normal text-ink">{title}</h1>
          <p className="mt-2 text-sm text-ink-soft">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </main>
    </div>
  );
}
