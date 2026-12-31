"use client";
import Link from "next/link";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { authErrorMessage, useAuth } from "@/lib/auth";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { AccountsNotConfigured } from "@/components/auth/NotConfigured";
import { GuestButton } from "@/components/auth/GuestButton";
import { Button, Field, Input, Notice } from "@/components/ui";
import { useMessages } from "@/lib/useMessages";
import { authMessages } from "@/messages/auth";

const safeNext = (n: string | null) => (n && n.startsWith("/") && !n.startsWith("//") ? n : "/dashboard");

function LoginInner() {
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const router = useRouter();
  const t = useMessages(authMessages);
  const { status, firebaseEnabled, signIn, resetPassword, enterGuest } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (params.get("guest") === "1" && status === "signedOut") {
      enterGuest();
      router.replace(next);
    } else if (status === "user" || status === "guest") router.replace(next);
  }, [status, params, enterGuest, router, next]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError(t("vEmail"));
    if (!password) return setError(t("vPassword"));
    setBusy(true);
    try {
      await signIn(email.trim(), password);
      router.replace(next);
    } catch (err) {
      setError(authErrorMessage(err, t.lang));
    } finally {
      setBusy(false);
    }
  };

  const forgot = async () => {
    setError(null);
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError(t("forgotNeedEmail"));
    try {
      await resetPassword(email.trim());
      setInfo(t("resetSent"));
    } catch (err) {
      setError(authErrorMessage(err, t.lang));
    }
  };

  return (
    <AuthFrame title={t("loginTitle")} subtitle={t("loginSub")}>
      {!firebaseEnabled ? (
        <div className="space-y-6">
          <AccountsNotConfigured />
          <GuestButton next={next} variant="primary" />
        </div>
      ) : (
        <>
          <form onSubmit={submit} className="space-y-4" noValidate>
            <Field label={t("email")} htmlFor="email">
              <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </Field>
            <Field label={t("password")} htmlFor="password">
              <Input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </Field>
            {error && <Notice tone="error">{error}</Notice>}
            {info && <Notice>{info}</Notice>}
            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              {busy ? t("signingIn") : t("signIn")}
            </Button>
            <button type="button" onClick={forgot} className="w-full text-center text-xs font-semibold text-ink-soft hover:text-ink hover:underline">
              {t("forgot")}
            </button>
          </form>
          <div className="my-6 flex items-center gap-3 text-xs text-ink-soft" aria-hidden>
            <span className="h-px flex-1 bg-line" />
            {t("or")}
            <span className="h-px flex-1 bg-line" />
          </div>
          <GuestButton next={next} />
        </>
      )}
      <p className="mt-8 text-center text-sm text-ink-soft">
        {t("newHere")}{" "}
        <Link href="/signup" className="font-semibold text-accent hover:underline">
          {t("createAnAccount")}
        </Link>
      </p>
    </AuthFrame>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginInner />
    </Suspense>
  );
}
