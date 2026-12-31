"use client";
import { useState } from "react";
import { Button, Notice } from "@/components/ui";
import { authErrorMessage } from "@/lib/auth";
import type { GoogleHelper } from "@/components/auth/useAccountEntry";
import { useMessages } from "@/lib/useMessages";
import { authMessages } from "@/messages/auth";

/** Google sign-in works for both new and returning learners. */
export function GoogleButton({ google, helper, waiting, disabled }: { google: () => Promise<void>; helper: GoogleHelper; waiting: boolean; disabled?: boolean }) {
  const t = useMessages(authMessages);
  const [error, setError] = useState<string | null>(null);
  const preparing = helper === "loading";
  // A blocked helper is reported straight away, before the learner presses a button that cannot work.
  const problem = error ?? (helper === "failed" ? t("errGoogleLoad") : null);

  const start = async () => {
    setError(null);
    try {
      await google();
    } catch (err) {
      setError((err as { code?: string })?.code === "auth/operation-not-allowed" ? t("errGoogleOff") : authErrorMessage(err, t.lang));
    }
  };

  return (
    <>
      <Button type="button" variant="secondary" size="lg" className="w-full" onClick={start} disabled={disabled || preparing} aria-busy={preparing}>
        <svg viewBox="0 0 48 48" className="h-5 w-5 shrink-0" aria-hidden>
          <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
          <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
          <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
          <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
        </svg>
        {preparing ? t("googlePreparing") : t("googleBtn")}
      </Button>
      {/* Right under the button: further down the form it can be off screen. */}
      {waiting && (
        <p role="status" className="mt-3 text-center text-xs leading-relaxed text-ink-soft">
          {t("googleWaiting")}
        </p>
      )}
      {problem && !waiting && !preparing && (
        <div className="mt-3">
          <Notice tone="error">{problem}</Notice>
        </div>
      )}
      {/* Some blockers close the window without any error, so this always shows. errGoogleLoad already says it. */}
      {helper !== "failed" && <p className="mt-3 text-center text-xs leading-relaxed text-ink-soft">{t("googleBlockerHint")}</p>}
    </>
  );
}

export function OrDivider() {
  const t = useMessages(authMessages);
  return (
    <div className="my-6 flex items-center gap-3 text-xs text-ink-soft" aria-hidden>
      <span className="h-px flex-1 bg-line" />
      {t("or")}
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}
