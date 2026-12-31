"use client";
import Link from "next/link";
import { useAuth } from "@/lib/auth";
import { useMessages } from "@/lib/useMessages";
import { landingMessages } from "@/messages/landing";

export function LandingAuthCta() {
  const { status } = useAuth();
  const t = useMessages(landingMessages);
  if (status === "user" || status === "guest")
    return (
      <Link href="/dashboard" className="whitespace-nowrap rounded-full border border-gold/40 px-4 py-2 text-[13px] font-semibold text-gold transition hover:bg-gold hover:text-forest-950 sm:px-5">
        {t("openDashboard")}
      </Link>
    );
  return (
    <div className="flex items-center gap-2">
      <Link href="/login" className="px-3 py-2 text-[13px] font-semibold text-ivory/75 transition hover:text-gold">
        {t("signIn")}
      </Link>
      <Link href="/signup" className="hidden rounded-full border border-gold/40 px-5 py-2 text-[13px] font-semibold text-gold transition hover:bg-gold hover:text-forest-950 sm:inline-flex">
        {t("ctaStart")}
      </Link>
    </div>
  );
}
