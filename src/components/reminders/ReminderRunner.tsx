"use client";
import { useEffect, useMemo, useState } from "react";
import { LinkButton, Button } from "@/components/ui";
import { Icon } from "@/components/icons";
import { useUserData } from "@/lib/data/UserDataProvider";
import { dayKey } from "@/lib/dates";
import { latestSessionAt, nextReminderAt, reminderTimeOn, shouldRemind } from "@/lib/reminders";
import { useMessages } from "@/lib/useMessages";
import { remindersMessages } from "@/messages/reminders";
import { DISMISSED_KEY, LAST_FIRED_KEY, notificationsSupported, readKey, showReminderNotification, useStoredValue, writeKey } from "./notifications";

/** A timer firing within this window after the reminder time counts as "on time"; later wake-ups only show the banner. */
const LIVE_WINDOW_MS = 5 * 60_000;
/** Re-check at least this often, so sleep/clock changes don't leave a stale timer. */
const MAX_DELAY_MS = 30 * 60_000;
const REMINDER_URL = "/dashboard";

/**
 * Delivers the daily reminder while a TIBYAN tab (or the installed app) is
 * open. There is no push server: nothing fires when the app is closed.
 * Mount once inside the signed-in app shell.
 */
export function ReminderRunner() {
  const { status, prefs, data } = useUserData();
  const t = useMessages(remindersMessages);
  const enabled = status === "ready" && !!prefs.reminders?.enabled;
  const time = prefs.reminders?.time ?? "";
  const lastStudy = useMemo(() => latestSessionAt(data.sessions), [data.sessions]);
  const title = t("notifTitle");
  const body = t("notifBody");

  const [now, setNow] = useState<number | null>(null);
  const lastFired = useStoredValue(LAST_FIRED_KEY);
  const dismissed = useStoredValue(DISMISSED_KEY);

  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const tick = (fromTimer: boolean) => {
      clearTimeout(timer);
      const n = new Date();
      setNow(n.getTime());
      const due = reminderTimeOn(time, n).getTime();
      const today = dayKey(n);
      const live = fromTimer && n.getTime() >= due && n.getTime() - due < LIVE_WINDOW_MS;
      // Re-read storage right before firing so another tab that already fired wins.
      if (live && shouldRemind(lastStudy, n) && readKey(LAST_FIRED_KEY) !== today && notificationsSupported() && Notification.permission === "granted") {
        writeKey(LAST_FIRED_KEY, today);
        void showReminderNotification({ title, body, url: REMINDER_URL });
      }
      const delay = Math.min(nextReminderAt(time, n).getTime() - n.getTime(), MAX_DELAY_MS);
      // Small jitter spreads simultaneous tabs so the localStorage guard can take effect.
      timer = setTimeout(() => tick(true), Math.max(delay, 0) + Math.floor(Math.random() * 1500));
    };

    const onVisible = () => {
      if (document.visibilityState === "visible") tick(false);
    };
    const first = setTimeout(() => tick(false), 0);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(first);
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [enabled, time, lastStudy, title, body]);

  if (!enabled || now === null) return null;
  const n = new Date(now);
  const today = dayKey(n);
  const showBanner = now >= reminderTimeOn(time, n).getTime() && shouldRemind(lastStudy, n) && dismissed !== today && lastFired !== today;
  if (!showBanner) return null;
  return <ReminderBanner onDismiss={() => writeKey(DISMISSED_KEY, today)} />;
}

/** Gentle, dismissible in-app reminder (used when a system notification wasn't shown). */
export function ReminderBanner({ onDismiss, href = REMINDER_URL }: { onDismiss: () => void; href?: string }) {
  const t = useMessages(remindersMessages);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[70] flex justify-center px-4 md:bottom-6 md:justify-end md:pe-6" role="status" aria-live="polite">
      <div className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border border-accent/40 bg-surface/95 p-4 shadow-xl backdrop-blur">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent" aria-hidden>
          <Icon.Clock className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink">{t("bannerTitle")}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">{t("bannerBody")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <LinkButton href={href} size="sm" aria-label={t("bannerCta")}>
              {t("bannerCta")}
            </LinkButton>
            <Button variant="ghost" size="sm" onClick={onDismiss}>
              {t("bannerDismiss")}
            </Button>
          </div>
        </div>
        <button type="button" onClick={onDismiss} className="-me-1 -mt-1 rounded-md p-1 text-ink-soft hover:bg-surface-2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50" aria-label={t("bannerDismiss")}>
          <Icon.X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
