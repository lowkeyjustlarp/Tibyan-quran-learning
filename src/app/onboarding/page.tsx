"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { RequireLearner } from "@/components/RequireLearner";
import { useUserData } from "@/lib/data/UserDataProvider";
import { useSurahList } from "@/lib/quran/hooks";
import { generateDailyPlan } from "@/lib/plan";
import type { GoalFocus, LearningStyle, Level, Preferences, UiLang } from "@/lib/data/types";
import { translationsFor } from "@/lib/quran/sources";
import { LANGUAGES, UI_LANGS } from "@/lib/languages";
import { applyLanguage } from "@/lib/theme";
import type { TranslationId } from "@/lib/quran/types";
import { Logo } from "@/components/Logo";
import { Button, Field, Input, ProgressBar, Select, cx } from "@/components/ui";
import { Icon } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { useMessages } from "@/lib/useMessages";
import { onboardingMessages } from "@/messages/onboarding";

type OKey = keyof (typeof onboardingMessages)["en"];
const FOCUS: { v: GoalFocus; t: OKey; d: OKey }[] = [
  { v: "memorization", t: "fMemTitle", d: "fMemDesc" },
  { v: "understanding", t: "fUndTitle", d: "fUndDesc" },
  { v: "vocabulary", t: "fVocTitle", d: "fVocDesc" },
  { v: "revision", t: "fRevTitle", d: "fRevDesc" },
];
const LEVELS: { v: Level; t: OKey; d: OKey }[] = [
  { v: "beginner", t: "lBegTitle", d: "lBegDesc" },
  { v: "intermediate", t: "lIntTitle", d: "lIntDesc" },
  { v: "advanced", t: "lAdvTitle", d: "lAdvDesc" },
];
const STYLES: { v: LearningStyle; t: OKey; d: OKey }[] = [
  { v: "reading", t: "sReadTitle", d: "sReadDesc" },
  { v: "listening", t: "sListenTitle", d: "sListenDesc" },
  { v: "recall", t: "sRecallTitle", d: "sRecallDesc" },
  { v: "mix", t: "sMixTitle", d: "sMixDesc" },
];
const MINUTES = [5, 10, 15, 20, 30, 45, 60];

function Choice({ selected, onClick, title, desc, multi }: { selected: boolean; onClick: () => void; title: string; desc: string; multi?: boolean }) {
  return (
    <button
      type="button"
      role={multi ? "checkbox" : "radio"}
      aria-checked={selected}
      onClick={onClick}
      className={cx(
        "flex w-full items-start gap-3 rounded-xl border p-4 text-start transition duration-200",
        selected ? "border-accent bg-accent-soft/40 shadow-sm" : "border-line bg-surface hover:border-line-strong",
      )}
    >
      <span className={cx("mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border", multi ? "rounded-md" : "rounded-full", selected ? "border-accent bg-accent text-on-primary" : "border-line-strong")} aria-hidden>
        {selected && <Icon.Check className="h-3.5 w-3.5" />}
      </span>
      <span>
        <span className="block font-semibold text-ink">{title}</span>
        <span className="mt-0.5 block text-sm text-ink-soft">{desc}</span>
      </span>
    </button>
  );
}

function Onboarding() {
  const { prefs, data, updatePrefs } = useUserData();
  const { data: surahs } = useSurahList();
  const router = useRouter();
  const toast = useToast();
  const t = useMessages(onboardingMessages);
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Preferences>(prefs);
  const [saving, setSaving] = useState(false);
  const set = (p: Partial<Preferences>) => setDraft((d) => ({ ...d, ...p }));
  const plan = useMemo(() => generateDailyPlan(draft, data, surahs), [draft, data, surahs]);

  const steps = [
    {
      title: t("s1Title"),
      sub: t("s1Sub"),
      body: (
        <div className="grid gap-3 sm:grid-cols-2" role="group" aria-label={t("s1Aria")}>
          {FOCUS.map((f) => (
            <Choice
              key={f.v}
              multi
              selected={draft.focuses.includes(f.v)}
              onClick={() => set({ focuses: draft.focuses.includes(f.v) ? draft.focuses.filter((x) => x !== f.v) : [...draft.focuses, f.v] })}
              title={t(f.t)}
              desc={t(f.d)}
            />
          ))}
        </div>
      ),
      valid: draft.focuses.length > 0,
    },
    {
      title: t("s2Title"),
      sub: t("s2Sub"),
      body: (
        <div className="grid gap-3" role="radiogroup" aria-label={t("s2Aria")}>
          {LEVELS.map((l) => (
            <Choice key={l.v} selected={draft.level === l.v} onClick={() => set({ level: l.v })} title={t(l.t)} desc={t(l.d)} />
          ))}
        </div>
      ),
      valid: true,
    },
    {
      title: t("s3Title"),
      sub: t("s3Sub"),
      body: (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("uiLangLabel")} htmlFor="ob-lang">
            <Select id="ob-lang" value={draft.uiLang} onChange={(e) => { const v = e.target.value as UiLang; set({ uiLang: v, tutorLanguage: v, translation: LANGUAGES[v].translation }); applyLanguage(v); }}>
              {UI_LANGS.map((l) => (
                <option key={l} value={l}>
                  {LANGUAGES[l].native}
                  {LANGUAGES[l].native !== LANGUAGES[l].name ? ` — ${LANGUAGES[l].name}` : ""}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("translationLabel")} htmlFor="ob-tr">
            <Select id="ob-tr" value={draft.translation} onChange={(e) => set({ translation: e.target.value as TranslationId })}>
              {translationsFor(draft.uiLang).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} — {t.languageName}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      ),
      valid: true,
    },
    {
      title: t("s4Title"),
      sub: t("s4Sub"),
      body: (
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("s4Aria")}>
          {MINUTES.map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={draft.dailyMinutes === m}
              onClick={() => set({ dailyMinutes: m })}
              className={cx("h-14 min-w-[84px] rounded-xl border px-4 font-display text-lg transition", draft.dailyMinutes === m ? "border-accent bg-accent-soft/50 text-ink" : "border-line bg-surface text-ink-soft hover:border-line-strong")}
            >
              {m} <span className="text-xs">{t("min")}</span>
            </button>
          ))}
        </div>
      ),
      valid: true,
    },
    {
      title: t("s5Title"),
      sub: t("s5Sub"),
      body: (
        <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label={t("s5Aria")}>
          {STYLES.map((s) => (
            <Choice key={s.v} selected={draft.style === s.v} onClick={() => set({ style: s.v })} title={t(s.t)} desc={t(s.d)} />
          ))}
        </div>
      ),
      valid: true,
    },
    {
      title: t("s6Title"),
      sub: t("s6Sub"),
      body: (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("nameLabel")} htmlFor="ob-name">
            <Input id="ob-name" value={draft.displayName} maxLength={60} onChange={(e) => set({ displayName: e.target.value })} placeholder={t("namePlaceholder")} />
          </Field>
          <Field label={t("focusSurahLabel")} htmlFor="ob-surah" hint={t("focusSurahHint")}>
            <Select id="ob-surah" value={draft.focusSurah ?? ""} onChange={(e) => set({ focusSurah: e.target.value ? Number(e.target.value) : null })}>
              <option value="">{t("suggest")}</option>
              {surahs?.map((s) => (
                <option key={s.number} value={s.number}>
                  {s.number}. {s.transliteration} ({t.tn("ayahCount", s.ayahCount)})
                </option>
              ))}
            </Select>
          </Field>
        </div>
      ),
      valid: true,
    },
    {
      title: t("s7Title"),
      sub: t("s7Sub", { n: draft.dailyMinutes }),
      body: (
        <ol className="space-y-3">
          {plan.items.map((i) => (
            <li key={i.id} className="rounded-xl border border-line bg-surface p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="font-semibold text-ink">{i.title}</p>
                <span className="text-xs tabular-nums text-ink-soft">{t("minutes", { n: i.minutes })}</span>
              </div>
              <p className="mt-1 text-sm text-ink-soft">{i.reason}</p>
            </li>
          ))}
        </ol>
      ),
      valid: true,
    },
  ];

  const finish = async (skip = false) => {
    setSaving(true);
    try {
      await updatePrefs(skip ? { onboarded: true } : { ...draft, onboarded: true });
      router.replace("/dashboard");
    } catch {
      setSaving(false);
      toast(t("saveFailed"), "error");
    }
  };

  const s = steps[step];
  return (
    <div className="relative min-h-dvh overflow-hidden">
      <div className="pattern-girih pointer-events-none absolute inset-0 opacity-[0.07]" aria-hidden />
      <div className="relative mx-auto flex min-h-dvh max-w-2xl flex-col px-5 py-8">
        <div className="flex items-center justify-between">
          <Logo href="/" />
          <button className="text-sm font-semibold text-ink-soft hover:text-ink" onClick={() => finish(true)} disabled={saving}>
            {t("skip")}
          </button>
        </div>
        <ProgressBar value={step + 1} max={steps.length} label={t("progress")} className="mt-8" />
        <main id="main" className="flex flex-1 flex-col justify-center py-10">
          <div key={step} className="animate-rise [animation-duration:0.6s]">
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-accent">
              {t("stepOf", { n: step + 1, total: steps.length })}
            </p>
            <h1 className="mt-2 font-display text-3xl text-ink md:text-4xl">{s.title}</h1>
            <p className="mt-2 text-ink-soft">{s.sub}</p>
            <div className="mt-8">{s.body}</div>
          </div>
        </main>
        <div className="flex items-center justify-between border-t border-line pt-5">
          <Button variant="ghost" onClick={() => setStep((x) => x - 1)} disabled={step === 0 || saving}>
            {t("back")}
          </Button>
          {step < steps.length - 1 ? (
            <Button onClick={() => setStep((x) => x + 1)} disabled={!s.valid}>
              {t("next")}
            </Button>
          ) : (
            <Button onClick={() => finish()} disabled={saving}>
              {saving ? t("saving") : t("start")}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <RequireLearner allowNotOnboarded>
      <Onboarding />
    </RequireLearner>
  );
}
