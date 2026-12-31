"use client";
import { useSyncExternalStore } from "react";

/** Browser notification helpers shared by ReminderRunner and ReminderSettings. */

export type PermissionState = NotificationPermission | "unsupported";

export const REMINDER_TAG = "tibyan-daily-reminder";
/** localStorage: local day (YYYY-MM-DD) a reminder notification was last shown — guards duplicates across tabs. */
export const LAST_FIRED_KEY = "tibyan:reminders:lastFired";
/** localStorage: local day the in-app banner was dismissed. */
export const DISMISSED_KEY = "tibyan:reminders:bannerDismissed";

const PERM_EVENT = "tibyan:notification-permission";
const STORE_EVENT = "tibyan:reminders-store";

export function notificationsSupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

function readPermission(): PermissionState {
  return notificationsSupported() ? Notification.permission : "unsupported";
}

function subscribePermission(cb: () => void) {
  window.addEventListener(PERM_EVENT, cb);
  window.addEventListener("focus", cb);
  document.addEventListener("visibilitychange", cb);
  let status: PermissionStatus | null = null;
  let cancelled = false;
  navigator.permissions
    ?.query({ name: "notifications" as PermissionName })
    .then((s) => {
      if (cancelled) return;
      status = s;
      s.addEventListener("change", cb);
    })
    .catch(() => {});
  return () => {
    cancelled = true;
    window.removeEventListener(PERM_EVENT, cb);
    window.removeEventListener("focus", cb);
    document.removeEventListener("visibilitychange", cb);
    status?.removeEventListener("change", cb);
  };
}

/** Current notification permission; null during server render. */
export function useNotificationPermission(): PermissionState | null {
  return useSyncExternalStore(subscribePermission, readPermission, () => null);
}

/** Asks for permission. Call only from a user gesture (button click). */
export async function requestNotificationPermission(): Promise<PermissionState> {
  if (!notificationsSupported()) return "unsupported";
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return readPermission();
  } finally {
    window.dispatchEvent(new Event(PERM_EVENT));
  }
}

/**
 * Shows a notification via the active service worker when there is one
 * (required on Android; its notificationclick opens data.url), else via the
 * page's Notification constructor. Never asks for permission.
 */
export async function showReminderNotification({ title, body, url, tag = REMINDER_TAG }: { title: string; body: string; url: string; tag?: string }): Promise<boolean> {
  if (!notificationsSupported() || Notification.permission !== "granted") return false;
  const options: NotificationOptions = { body, tag, icon: "/pwa-icon?size=192", data: { url } };
  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg?.active) {
        await reg.showNotification(title, options);
        return true;
      }
    }
    const n = new Notification(title, options);
    n.onclick = () => {
      window.focus();
      if (location.pathname !== url) location.assign(url);
      n.close();
    };
    return true;
  } catch {
    return false;
  }
}

/* ─── Tiny localStorage store (cross-tab via "storage" events) ─────────── */

function readKey(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeKey(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage unavailable (private mode) — best effort */
  }
  window.dispatchEvent(new Event(STORE_EVENT));
}

function subscribeStore(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(STORE_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(STORE_EVENT, cb);
  };
}

export function useStoredValue(key: string): string | null {
  return useSyncExternalStore(subscribeStore, () => readKey(key), () => null);
}

export { readKey };
