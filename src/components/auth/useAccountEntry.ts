"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useUserData } from "@/lib/data/UserDataProvider";
import { useToast } from "@/components/Toast";
import { msg } from "@/lib/messages";
import { authMessages } from "@/messages/auth";

/**
 * Shared by sign-in and sign-up: sends a signed-in learner to `next`, first moving
 * guest progress into the account when (and only when) that account is brand new.
 */
export function useAccountEntry(next: string, lang: string) {
  const router = useRouter();
  const toast = useToast();
  const { status, signInWithGoogle } = useAuth();
  const { status: dataStatus, storeKind, guestHasData, importGuestData } = useUserData();
  const [hasGuest, setHasGuest] = useState(false);
  const [bringGuest, setBringGuest] = useState(true);
  const [busy, setBusy] = useState(false);
  /** null: nothing to finish; otherwise whether to import guest data once the account's store is ready. */
  const [importChoice, setImportChoice] = useState<boolean | null>(null);
  const finished = useRef(false);
  /** The Google window is open. The page stays usable: that window may be hidden or already gone. */
  const [waiting, setWaiting] = useState(false);
  const attempt = useRef(0);

  // localStorage is only readable after mount.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setHasGuest(guestHasData()), [guestHasData]);

  useEffect(() => {
    if (importChoice === null || finished.current || status !== "user" || dataStatus !== "ready" || storeKind !== "firestore") return;
    finished.current = true;
    (async () => {
      if (importChoice) {
        try {
          if (await importGuestData()) toast(msg(authMessages, lang, "toastMoved"), "success");
        } catch (e) {
          toast(msg(authMessages, lang, "toastMoveFailed", { error: e instanceof Error ? e.message : msg(authMessages, lang, "unknownError") }), "error");
        }
      }
      // The learner gate sends new learners on to onboarding automatically.
      router.replace(next);
    })();
  }, [importChoice, status, dataStatus, storeKind, importGuestData, router, toast, lang, next]);

  useEffect(() => {
    if (status === "user" && importChoice === null && !busy && !waiting) router.replace(next);
  }, [status, importChoice, busy, waiting, router, next]);

  /** Signs in with Google. Closing the Google window is not an error; calling again opens a new one. */
  const google = async () => {
    const current = ++attempt.current;
    setWaiting(true);
    try {
      const { isNew } = await signInWithGoogle();
      if (isNew) setImportChoice(hasGuest && bringGuest);
    } catch (e) {
      const code = (e as { code?: string })?.code;
      if (code !== "auth/popup-closed-by-user" && code !== "auth/cancelled-popup-request" && code !== "auth/user-cancelled") throw e;
    } finally {
      if (current === attempt.current) setWaiting(false);
    }
  };

  return { hasGuest, bringGuest, setBringGuest, busy, setBusy, setImportChoice, google, waiting };
}
