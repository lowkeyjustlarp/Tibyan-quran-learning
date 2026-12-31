"use client";
import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useUserData } from "@/lib/data/UserDataProvider";
import { Button, Notice } from "./ui";
import { BrandLoader } from "./BrandLoader";
import { useLocaleReady, useMessages } from "@/lib/useMessages";
import { shellMessages } from "@/messages/shell";

export function Splash({ label }: { label?: string }) {
  const m = useMessages(shellMessages);
  return <BrandLoader label={label ?? m("preparing")} />;
}

/** Ensures there is a learner (guest or account) with loaded data, and that onboarding has happened. */
export function RequireLearner({ children, allowNotOnboarded = false }: { children: ReactNode; allowNotOnboarded?: boolean }) {
  const { status: auth } = useAuth();
  const { status, error, prefs, reload } = useUserData();
  const router = useRouter();
  const path = usePathname();
  const m = useMessages(shellMessages);
  const localeReady = useLocaleReady(prefs.uiLang);

  useEffect(() => {
    if (auth === "signedOut") router.replace(`/login?next=${encodeURIComponent(path)}`);
  }, [auth, path, router]);

  useEffect(() => {
    if (status === "ready" && !prefs.onboarded && !allowNotOnboarded) router.replace("/onboarding");
  }, [status, prefs.onboarded, allowNotOnboarded, router]);

  if (status === "error")
    return (
      <div className="mx-auto max-w-md p-8">
        <Notice tone="error" title={m("loadError")}>
          {error}
        </Notice>
        <Button className="mt-4" onClick={reload}>
          {m("tryAgain")}
        </Button>
      </div>
    );
  if (auth === "loading" || auth === "signedOut" || status !== "ready" || !localeReady) return <Splash />;
  if (!prefs.onboarded && !allowNotOnboarded) return <Splash />;
  return <>{children}</>;
}
