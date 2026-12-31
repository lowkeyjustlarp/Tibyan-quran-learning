"use client";
import { Checkbox } from "@/components/controls";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { authErrorMessage, useAuth } from "@/lib/auth";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { AccountsNotConfigured } from "@/components/auth/NotConfigured";
import { GuestButton } from "@/components/auth/GuestButton";
import { GoogleButton, OrDivider } from "@/components/auth/GoogleButton";
import { useAccountEntry } from "@/components/auth/useAccountEntry";
import { Button, Field, Input, Notice } from "@/components/ui";
import { useMessages } from "@/lib/useMessages";
import { authMessages } from "@/messages/auth";

export default function SignupPage() {
  const t = useMessages(authMessages);
  const { lang } = t;
  const { firebaseEnabled, signUp } = useAuth();
  const { hasGuest, bringGuest, setBringGuest, busy, setBusy, setImportChoice, google, waiting } = useAccountEntry("/dashboard", lang);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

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
      setImportChoice(hasGuest && bringGuest);
      await signUp(email.trim(), password, name.trim());
    } catch (err) {
      setImportChoice(null);
      setErrors({ form: authErrorMessage(err, lang) });
      setBusy(false);
    }
  };

  const withGoogle = async () => {
    setErrors({});
    try {
      await google();
    } catch (err) {
      setErrors({ google: (err as { code?: string })?.code === "auth/operation-not-allowed" ? t("errGoogleOff") : authErrorMessage(err, lang) });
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
          <GoogleButton onClick={withGoogle} disabled={busy} />
          {waiting && (
            <p role="status" className="mt-3 text-center text-xs leading-relaxed text-ink-soft">
              {t("googleWaiting")}
            </p>
          )}
          {errors.google && (
            <div className="mt-3">
              <Notice tone="error">{errors.google}</Notice>
            </div>
          )}
          <OrDivider />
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
          <OrDivider />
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
