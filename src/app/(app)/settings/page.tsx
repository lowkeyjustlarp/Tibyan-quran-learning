"use client";
import { motionMessages } from "@/messages/motion";
import { recordingSettingsMessages } from "@/messages/recordingSettings";
import { RecordingsManager } from "@/components/recording/RecordingsManager";
import { ReminderSettings } from "@/components/reminders/ReminderSettings";
import { Slider, Switch } from "@/components/controls";
import { PalettePicker } from "@/components/PalettePicker";
import { LANGUAGES, UI_LANGS } from "@/lib/languages";
import { loadLocale } from "@/lib/locales";
import { toneLabel, translate, useT } from "@/lib/i18n";
import { shellMessages } from "@/messages/shell";
import { TEXT_TONES } from "@/lib/data/types";
import Link from "next/link";
import { Fragment, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useUserData } from "@/lib/data/UserDataProvider";
import { authErrorMessage, useAuth } from "@/lib/auth";
import { firebaseAuth } from "@/lib/firebase";
import { quran } from "@/lib/quran/client";
import { useSurahList } from "@/lib/quran/hooks";
import { RECITERS, TEXT_SOURCE, translationInfo, translationsFor } from "@/lib/quran/sources";
import type { Ayah } from "@/lib/quran/types";
import type { GoalFocus, Level, LearningStyle, Preferences, UiLang } from "@/lib/data/types";
import { Badge, Button, Card, Dialog, Field, Input, LinkButton, Notice, PageHeader, Segmented, Select, cx } from "@/components/ui";
import { Icon } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { useMessages } from "@/lib/useMessages";
import { settingsMessages } from "@/messages/settings";

const FOCUSES = [
  { value: "memorization", label: "focusMemorization" },
  { value: "understanding", label: "focusUnderstanding" },
  { value: "vocabulary", label: "focusVocabulary" },
  { value: "revision", label: "focusRevision" },
] as const satisfies readonly { value: GoalFocus; label: keyof typeof settingsMessages.en }[];

/** Replaces {name} placeholders in a translated string with React nodes. */
function rich(s: string, nodes: Record<string, ReactNode>): ReactNode[] {
  return s.split(/(\{\w+\})/g).map((part, i) => {
    const k = part.match(/^\{(\w+)\}$/)?.[1];
    return <Fragment key={i}>{k && k in nodes ? nodes[k] : part}</Fragment>;
  });
}

function Section({ id, title, description, children }: { id: string; title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <Card aria-labelledby={`${id}-title`} className="scroll-mt-24">
      <div id={id} className="grid gap-6 md:grid-cols-[220px_1fr]">
        <div>
          <h2 id={`${id}-title`} className="font-display text-lg text-ink">
            {title}
          </h2>
          {description && <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">{description}</p>}
        </div>
        <div className="space-y-5">{children}</div>
      </div>
    </Card>
  );
}

function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  return <Switch className="w-full" checked={checked} onChange={onChange} label={label} description={description} />;
}

/** Sign-out / guest controls (the sidebar has them on desktop; this is where phones find them). */
function AccountActions() {
  const { status, signOut } = useAuth();
  const sh = useMessages(shellMessages);
  const tt = useT();
  const router = useRouter();
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
      {status === "guest" && (
        <LinkButton href="/signup" size="sm">
          {sh("createAccount")}
        </LinkButton>
      )}
      <Button
        size="sm"
        variant="secondary"
        onClick={async () => {
          await signOut();
          router.push("/");
        }}
      >
        {status === "guest" ? sh("leaveGuest") : tt("common.signOut")}
      </Button>
    </div>
  );
}

export default function SettingsPage() {
  const { prefs, updatePrefs, storeKind } = useUserData();
  const { data: surahs } = useSurahList();
  const toast = useToast();
  const t = useMessages(settingsMessages);
  const rec = useMessages(recordingSettingsMessages);
  const mo = useMessages(motionMessages);
  const [name, setName] = useState(prefs.displayName);
  const [preview, setPreview] = useState<Ayah | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);

  useEffect(() => {
    quran
      .getSurah(1)
      .then((s) => setPreview(s.ayahs[0]))
      .catch((e: Error) => setPreviewError(e.message));
  }, []);

  const set = (patch: Partial<Preferences>, msg = t("saved")) =>
    updatePrefs(patch)
      .then(() => toast(msg, "success"))
      .catch(() => {});

  const toggleFocus = (f: GoalFocus) => {
    const next = prefs.focuses.includes(f) ? prefs.focuses.filter((x) => x !== f) : [...prefs.focuses, f];
    if (!next.length) return toast(t("keepFocus"), "info");
    set({ focuses: next });
  };

  return (
    <>
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")} />
      <div className="space-y-5">
        <Section id="profile" title={t("profileTitle")} description={t("profileDesc")}>
          <Field label={t("displayName")} htmlFor="s-name">
            <div className="flex gap-2">
              <Input id="s-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
              <Button variant="secondary" onClick={() => set({ displayName: name.trim().slice(0, 60) })} disabled={name === prefs.displayName}>
                {t("save")}
              </Button>
            </div>
          </Field>
          <p className="text-xs text-ink-soft">{storeKind === "firestore" ? t("storageFirestore") : t("storageLocal")}</p>
          <AccountActions />
        </Section>

        <Section id="reading" title={t("readingTitle")} description={t("readingDesc")}>
          <Field label={t("uiLang")}>
            <Select aria-label={t("uiLang")} value={prefs.uiLang} onChange={(e) => {
              const uiLang = e.target.value as UiLang;
              // Download the text first, so the page switches in one step.
              void loadLocale(uiLang).then(() => set({ uiLang }));
            }}>
              {UI_LANGS.map((l) => (
                <option key={l} value={l}>
                  {LANGUAGES[l].native}
                  {LANGUAGES[l].native !== LANGUAGES[l].name ? ` — ${LANGUAGES[l].name}` : ""}
                </option>
              ))}
            </Select>
          </Field>
          <p className="-mt-3 text-xs text-ink-soft">{t("uiLangNote")}</p>
          <Field label={t("translation")} htmlFor="s-tr" hint={t("translator", { name: translationInfo(prefs.translation).translator })}>
            <Select id="s-tr" value={prefs.translation} onChange={(e) => set({ translation: e.target.value as Preferences["translation"] })}>
              {translationsFor(prefs.uiLang).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} — {t.languageName}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("arabicSize", { n: prefs.arabicSize })} htmlFor="s-size">
            <Slider id="s-size" min={22} max={48} step={1} value={prefs.arabicSize} format={(v) => `${v}px`} onChange={(v) => updatePrefs({ arabicSize: v }).catch(() => {})} />
          </Field>
          <div className="rounded-xl border border-line bg-surface-2/50 p-4">
            {preview ? (
              <>
                <p className="quran text-right text-ink" style={{ fontSize: prefs.arabicSize }} lang="ar">
                  {preview.ar}
                </p>
                <p className="mt-2 text-[11px] text-ink-soft">{t("preview", { source: TEXT_SOURCE.name })}</p>
              </>
            ) : (
              <p className="text-sm text-ink-soft">{previewError ?? t("loadingPreview")}</p>
            )}
          </div>
          <Toggle checked={prefs.showTransliteration} onChange={(v) => set({ showTransliteration: v })} label={t("translit")} description={t("translitDesc")} />
          <Field label={t("theme")}>
            <Segmented<Preferences["theme"]> label={t("theme")} value={prefs.theme} onChange={(v) => set({ theme: v })} options={[{ value: "light", label: t("themeLight") }, { value: "dark", label: t("themeDark") }, { value: "system", label: t("themeSystem") }]} />
          </Field>
          <Field label={t("tone")} hint={t("toneHint")}>
            <Segmented<Preferences["tone"]> label={t("tone")} value={prefs.tone} onChange={(v) => set({ tone: v })} options={TEXT_TONES.map((v) => ({ value: v, label: toneLabel(prefs.uiLang, v) }))} />
          </Field>
          <p className="-mt-2 rounded-lg bg-surface-2 px-3 py-2 text-sm italic text-ink-soft">“{translate(prefs.uiLang, "tone.sample", prefs.tone)}”</p>
          <div>
            <p className="mb-2 text-[13px] font-semibold text-ink">{t("palette")}</p>
            <PalettePicker value={prefs.palette} onChange={(v) => set({ palette: v })} />
          </div>
          <Switch className="w-full" checked={prefs.reduceMotion} onChange={(v) => set({ reduceMotion: v })} label={mo("label")} description={mo("desc")} />
        </Section>

        <Section id="learning" title={t("learningTitle")} description={t("learningDesc")}>
          <Field label={t("dailyTime", { n: prefs.dailyMinutes })} htmlFor="s-min">
            <Slider id="s-min" min={5} max={120} step={5} value={prefs.dailyMinutes} format={(v) => `${v}′`} onChange={(v) => updatePrefs({ dailyMinutes: v }).catch(() => {})} />
          </Field>
          <fieldset>
            <legend className="mb-2 text-[13px] font-semibold text-ink">{t("focusAreas")}</legend>
            <div className="flex flex-wrap gap-2">
              {FOCUSES.map((f) => {
                const on = prefs.focuses.includes(f.value);
                return (
                  <button key={f.value} type="button" aria-pressed={on} onClick={() => toggleFocus(f.value)} className={cx("rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition", on ? "border-accent bg-accent-soft text-accent" : "border-line-strong text-ink-soft hover:text-ink")}>
                    {on && <Icon.Check className="me-1 inline h-3.5 w-3.5" />}
                    {t(f.label)}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <Field label={t("level")}>
            <Segmented<Level> label={t("level")} value={prefs.level} onChange={(v) => set({ level: v })} options={[{ value: "beginner", label: t("levelBeginner") }, { value: "intermediate", label: t("levelIntermediate") }, { value: "advanced", label: t("levelAdvanced") }]} />
          </Field>
          <Field label={t("style")}>
            <Segmented<LearningStyle> label={t("styleLabel")} value={prefs.style} onChange={(v) => set({ style: v })} options={[{ value: "reading", label: t("styleReading") }, { value: "listening", label: t("styleListening") }, { value: "recall", label: t("styleRecall") }, { value: "mix", label: t("styleMix") }]} />
          </Field>
          <Field label={t("memFocus")} htmlFor="s-focus" hint={t("memFocusHint")}>
            <Select id="s-focus" value={prefs.focusSurah ?? ""} onChange={(e) => set({ focusSurah: e.target.value ? Number(e.target.value) : null })}>
              <option value="">{t("memFocusNone")}</option>
              {surahs?.map((s) => (
                <option key={s.number} value={s.number}>
                  {s.number}. {s.transliteration} ({t.tn("ayahCount", s.ayahCount)})
                </option>
              ))}
            </Select>
          </Field>
        </Section>

        <Section id="reminders" title={t("remindersTitle")} description={t("remindersDesc")}>
          <ReminderSettings />
        </Section>

        <Section id="recordings" title={rec("settingsTitle")} description={rec("settingsDesc")}>
          <RecordingsManager />
        </Section>

        <Section id="audio" title={t("audioTitle")} description={t("audioDesc")}>
          <Field label={t("reciter")} htmlFor="s-rec">
            <Select id="s-rec" value={prefs.reciter} onChange={(e) => set({ reciter: e.target.value })}>
              {RECITERS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("repeat")}>
            <Segmented<number> label={t("repeat")} value={prefs.audioRepeat} onChange={(v) => set({ audioRepeat: v })} options={[1, 2, 3, 5, 7, 10].map((n) => ({ value: n, label: `×${n}` }))} size="sm" />
          </Field>
          <Toggle checked={prefs.autoAdvanceAudio} onChange={(v) => set({ autoAdvanceAudio: v })} label={t("autoAdvance")} description={t("autoAdvanceDesc")} />
        </Section>

        <Section id="tutor" title={t("tutorTitle")} description={t("tutorDesc")}>
          <Toggle checked={prefs.tutorEnabled} onChange={(v) => set({ tutorEnabled: v })} label={t("tutorEnable")} description={t("tutorEnableDesc")} />
          <Field label={t("tutorLang")}>
            <Select aria-label={t("tutorLang")} value={prefs.tutorLanguage} onChange={(e) => set({ tutorLanguage: e.target.value as UiLang })}>
              {UI_LANGS.map((l) => (
                <option key={l} value={l}>
                  {LANGUAGES[l].native}
                  {LANGUAGES[l].native !== LANGUAGES[l].name ? ` — ${LANGUAGES[l].name}` : ""}
                </option>
              ))}
            </Select>
          </Field>
          <Notice>{rich(t("tutorNotice"), { never: <strong>{t("never")}</strong> })}</Notice>
        </Section>

        <Section id="privacy" title={t("privacyTitle")} description={t("privacyDesc")}>
          <ul className="space-y-2.5 text-sm leading-relaxed text-ink-soft">
            {(
              [
                ["pGuestK", "pGuest"],
                ["pAccountsK", "pAccounts"],
                ["pAiK", "pAi"],
                ["pQuranK", "pQuran"],
                ["pTrackK", "pTrack"],
              ] as const
            ).map(([k, v]) => (
              <li key={k}>
                <strong className="text-ink">{t(k)}</strong> {t(v)}
              </li>
            ))}
          </ul>
          <Link href="/privacy" className="text-sm font-semibold text-accent hover:underline">
            {t("privacyLink")}
          </Link>
        </Section>

        <DataSection />
      </div>
    </>
  );
}

function DataSection() {
  const { exportData, deleteAllData, storeKind } = useUserData();
  const { status, signOut, deleteAccount } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const t = useMessages(settingsMessages);
  const [dialog, setDialog] = useState<"data" | "account" | null>(null);
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const download = () => {
    const blob = new Blob([JSON.stringify(exportData(), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tibyan-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast(t("exported"), "success");
  };

  const close = () => {
    setDialog(null);
    setConfirm("");
    setError(null);
  };

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      if (dialog === "account") {
        // Firebase requires a recent sign-in to delete an account. Check first so we never delete data but keep the account.
        const last = firebaseAuth().currentUser?.metadata.lastSignInTime;
        if (!last || Date.now() - new Date(last).getTime() > 5 * 60 * 1000) {
          setError(t("reauth"));
          return;
        }
        await deleteAllData();
        await deleteAccount();
        toast(t("accountDeleted"), "success");
        router.push("/");
      } else {
        await deleteAllData();
        if (status === "guest") {
          await signOut();
          router.push("/");
        }
        toast(t("dataDeleted"), "success");
        close();
      }
    } catch (e) {
      setError(authErrorMessage(e, t.lang));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section id="data" title={t("dataTitle")} description={t("dataDesc")}>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={download}>
          <Icon.Download className="h-4 w-4" /> {t("exportJson")}
        </Button>
        <Button variant="danger" onClick={() => setDialog("data")}>
          {t("deleteData")}
        </Button>
        {status === "user" && (
          <Button variant="danger" onClick={() => setDialog("account")}>
            {t("deleteAccount")}
          </Button>
        )}
      </div>
      {status === "guest" && (
        <Notice title={t("guestTitle")}>
          {rich(t(storeKind === "local" ? "guestBodyCarry" : "guestBody"), {
            link: (
              <LinkButton href="/signup" size="sm" variant="ghost" className="!px-1 !h-auto text-accent">
                {t("createAccount")}
              </LinkButton>
            ),
          })}
        </Notice>
      )}
      <Dialog
        open={dialog !== null}
        onClose={close}
        title={dialog === "account" ? t("dialogAccount") : t("dialogData")}
        footer={
          <>
            <Button variant="ghost" onClick={close}>
              {t("cancel")}
            </Button>
            <Button variant="danger" onClick={run} disabled={confirm !== "DELETE" || busy}>
              {busy ? t("deleting") : t("deletePermanently")}
            </Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-ink-soft">
          {dialog === "account" ? t("accountBody") : storeKind === "firestore" ? t("dataBodyAccount") : t("dataBodyBrowser")}
        </p>
        <p className="mt-3 text-sm text-ink-soft">{t("exportFirst")}</p>
        <Field label={t("confirmLabel")} htmlFor="confirm-del" error={error}>
          <Input id="confirm-del" dir="ltr" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
        </Field>
        {dialog === "account" && <Badge tone="red" className="mt-3">{t("recentSignIn")}</Badge>}
      </Dialog>
    </Section>
  );
}
