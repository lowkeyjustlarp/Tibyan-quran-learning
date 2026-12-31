"use client";
import { Checkbox } from "@/components/controls";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { authErrorMessage, useAuth } from "@/lib/auth";
import { msg } from "@/lib/messages";
import { useUserData } from "@/lib/data/UserDataProvider";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { AccountsNotConfigured } from "@/components/auth/NotConfigured";
import { GuestButton } from "@/components/auth/GuestButton";
import { Button, Field, Input, Notice } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { useMessages } from "@/lib/useMessages";
import { authMessages } from "@/messages/auth";

export default function SignupPage() {
  const router = useRouter();
  const toast = useToast();
  const t = useMessages(authMessages);
  const { lang } = t;
  const { status, firebaseEnabled, signUp } = useAuth();
  const { status: dataStatus, storeKind, guestHasData, importGuestData } = useUserData();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [bringGuest, setBringGuest] = useState(true);
  const [hasGuest, setHasGuest] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const pendingImport = useRef<boolean | null>(null);

  // localStorage is only readable after mount.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setHasGuest(guestHasData()), [guestHasData]);

  // Once the new account's data store is ready, optionally move guest progress into it.
  useEffect(() => {
    if (pendingImport.current === null || status !== "user" || dataStatus !== "ready" || storeKind !== "firestore") return;
    const doImport = pendingImport.current;
    pendingImport.current = null;
    (async () => {
      if (doImport) {
        try {
          if (await importGuestData()) toast(msg(authMessages, lang, "toastMoved"), "success");
        } catch (e) {
          toast(msg(authMessages, lang, "toastMoveFailed", { error: e instanceof Error ? e.message : msg(authMessages, lang, "unknownError") }), "error");
        }
      }
      // The learner gate sends new learners on to onboarding automatically.
      router.replace("/dashboard");
    })();
  }, [status, dataStatus, storeKind, importGuestData, router, toast, lang]);

  useEffect(() => {
    if (status === "user" && pendingImport.current === null && !busy) router.replace("/dashboard");
  }, [status, busy, router]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (name.length > 60) errs.name = t("vName");
    if (!/^\S+@\S+\.\S+$/.test(email)) errs.email = t("vEmail");
    if (password.length < 8) errs.password = t("vPasswordLen");
    if (password !== confirm) errs.confirm = t("vMatch");
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      pendingImport.current = hasGuest && bringGuest;
      await signUp(email.trim(), password, name.trim());
    } catch (err) {
      pendingImport.current = null;
      setErrors({ form: authErrorMessage(err, lang) });
      setBusy(false);
    }
  };

  return (
    <AuthFrame title={t("signupTitle")} subtitle={t("signupSub")}>
      {!firebaseEnabled ? (
        <div className="space-y-6">
          <AccountsNotConfigured />
          <GuestButton next="/onboarding" variant="primary" />
        </div>
      ) : (
        <>
          <form onSubmit={submit} className="space-y-4" noValidate>
            <Field label={t("nameLabel")} htmlFor="name" error={errors.name} hint={t("nameHint")}>
              <Input id="name" autoComplete="nickname" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
            </Field>
            <Field label={t("email")} htmlFor="email" error={errors.email}>
              <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!errors.email} />
            </Field>
            <Field label={t("password")} htmlFor="password" error={errors.password} hint={t("passwordHint")}>
              <Input id="password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={!!errors.password} />
            </Field>
            <Field label={t("confirm")} htmlFor="confirm" error={errors.confirm}>
              <Input id="confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-invalid={!!errors.confirm} />
            </Field>
            {hasGuest && (
              <Checkbox className="w-full rounded-lg border border-line bg-surface-2/50 p-3 text-ink" checked={bringGuest} onChange={setBringGuest}>
                {t("bringGuest")}
              </Checkbox>
            )}
            {errors.form && <Notice tone="error">{errors.form}</Notice>}
            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              {busy ? t("creating") : t("createAccount")}
            </Button>
          </form>
          <div className="my-6 flex items-center gap-3 text-xs text-ink-soft" aria-hidden>
            <span className="h-px flex-1 bg-line" />
            {t("or")}
            <span className="h-px flex-1 bg-line" />
          </div>
          <GuestButton next="/onboarding" />
        </>
      )}
      <p className="mt-8 text-center text-sm text-ink-soft">
        {t("haveAccount")}{" "}
        <Link href="/login" className="font-semibold text-accent hover:underline">
          {t("signIn")}
        </Link>
      </p>
      <p className="mt-3 text-center text-xs text-ink-soft">
        {t("agree")
          .split(/(\{link\})/)
          .map((part, i) =>
            part === "{link}" ? (
              <Link key={i} href="/privacy" className="underline">
                {t("privacyLink")}
              </Link>
            ) : (
              part
            ),
          )}
      </p>
    </AuthFrame>
  );
}
