"use client";
import { useId, useState } from "react";
import { Badge, Button, Field, Input, Notice } from "@/components/ui";
import { Switch } from "@/components/controls";
import { Icon } from "@/components/icons";
import { useUserData } from "@/lib/data/UserDataProvider";
import { buildReminderIcs, DEFAULT_REMINDER_TIME, parseReminderTime } from "@/lib/reminders";
import { useMessages } from "@/lib/useMessages";
import { remindersMessages } from "@/messages/reminders";
import { requestNotificationPermission, showReminderNotification, useNotificationPermission, type PermissionState } from "./notifications";

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const normalise = (time: string) => {
  const { h, m } = parseReminderTime(time);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
};

/** Body of the Settings → Reminders section. Persists via updatePrefs; never asks for permission unprompted. */
export function ReminderSettings() {
  const { prefs, updatePrefs } = useUserData();
  const t = useMessages(remindersMessages);
  const ids = useId();
  const reminders = prefs.reminders ?? { enabled: false, time: DEFAULT_REMINDER_TIME };
  const savedTime = normalise(reminders.time);
  const [draft, setDraft] = useState<string | null>(null);
  const time = draft ?? savedTime;
  const perm = useNotificationPermission();
  const [feedback, setFeedback] = useState<{ tone: "info" | "warn"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const setTime = (value: string) => {
    setDraft(value);
    if (TIME_RE.test(value) && value !== savedTime) void updatePrefs({ reminders: { ...reminders, time: value } });
  };

  const allow = async () => {
    setBusy(true);
    setFeedback(null);
    await requestNotificationPermission();
    setBusy(false);
  };

  const sendTest = async () => {
    setFeedback(null);
    if (perm !== "granted") {
      setFeedback({ tone: "info", text: t("testBanner") });
      return;
    }
    const ok = await showReminderNotification({ title: t("notifTitle"), body: t("notifBody"), url: "/dashboard" });
    setFeedback(ok ? { tone: "info", text: t("testSent") } : { tone: "warn", text: t("testFailed") });
  };

  const downloadIcs = () => {
    const url = `${window.location.origin}/dashboard`;
    const ics = buildReminderIcs({ time: savedTime, title: t("calEventTitle"), description: t("calEventDesc", { url }), url, startDate: new Date() });
    const href = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = href;
    a.download = "tibyan-reminder.ics";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  };

  return (
    <div className="flex flex-col gap-5">
      <Switch
        checked={reminders.enabled}
        onChange={(enabled) => void updatePrefs({ reminders: { ...reminders, time: savedTime, enabled } })}
        label={t("enableLabel")}
        description={t("enableDesc")}
      />

      <div className="max-w-[12rem]">
        <Field label={t("timeLabel")} hint={t("timeHint")} htmlFor={`${ids}-time`}>
          <Input id={`${ids}-time`} type="time" step={60} value={time} onChange={(e) => setTime(e.target.value)} onBlur={() => setDraft(null)} />
        </Field>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-line p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-ink">{t("permTitle")}</p>
          {perm && <PermBadge perm={perm} />}
        </div>
        {perm && <p className="text-xs leading-relaxed text-ink-soft">{t(permText[perm])}</p>}
        <div className="flex flex-wrap gap-2">
          {perm === "default" && (
            <Button size="sm" onClick={allow} disabled={busy}>
              {t("allowBtn")}
            </Button>
          )}
          <Button size="sm" variant="secondary" onClick={sendTest} disabled={!perm}>
            {t("testBtn")}
          </Button>
        </div>
        <p className="text-xs text-ink-soft" role="status" aria-live="polite">
          {feedback?.text}
        </p>
      </div>

      <div className="flex flex-col gap-2 rounded-xl border border-line p-4">
        <p className="text-sm font-semibold text-ink">{t("calTitle")}</p>
        <p className="text-xs leading-relaxed text-ink-soft">{t("calDesc")}</p>
        <div>
          <Button size="sm" variant="secondary" className="h-auto! min-h-8 max-w-full whitespace-normal! py-1.5 text-start" onClick={downloadIcs}>
            <Icon.Download className="h-4 w-4" />
            {t("calBtn")}
          </Button>
        </div>
        <p className="text-xs leading-relaxed text-ink-soft">{t("calHint")}</p>
      </div>

      <Notice title={t("limitsTitle")}>
        <ul className="list-disc space-y-1 ps-5">
          <li>{t("limits1")}</li>
          <li>{t("limits2")}</li>
          <li>{t("limits3")}</li>
          <li>{t("limits4")}</li>
        </ul>
      </Notice>
    </div>
  );
}

const permText = {
  granted: "permGranted",
  denied: "permDenied",
  default: "permDefault",
  unsupported: "permUnsupported",
} as const satisfies Record<PermissionState, string>;

function PermBadge({ perm }: { perm: PermissionState }) {
  const t = useMessages(remindersMessages);
  const map = {
    granted: { tone: "green", key: "stateGranted" },
    denied: { tone: "red", key: "stateDenied" },
    default: { tone: "neutral", key: "stateDefault" },
    unsupported: { tone: "neutral", key: "stateUnsupported" },
  } as const;
  const { tone, key } = map[perm];
  return <Badge tone={tone}>{t(key)}</Badge>;
}
