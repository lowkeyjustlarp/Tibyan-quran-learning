"use client";
import { useSyncExternalStore } from "react";

/**
 * Connectivity, as reliably as a browser allows: `navigator.onLine` and the
 * online/offline events, corrected by a cheap real request (HEAD of the web
 * manifest, bypassing every cache) when a fetch fails and every 20 s while
 * offline. `navigator.onLine` alone stays `true` on Wi-Fi without internet.
 */
const PROBE_URL = "/manifest.webmanifest";
const RETRY_MS = 20_000;

let online = true;
let started = false;
let timer: ReturnType<typeof setInterval> | null = null;
let probing: Promise<boolean> | null = null;
const listeners = new Set<() => void>();

function set(next: boolean) {
  if (next === online) return;
  online = next;
  listeners.forEach((l) => l());
  if (!online && !timer) timer = setInterval(() => void checkConnection(), RETRY_MS);
  if (online && timer) {
    clearInterval(timer);
    timer = null;
  }
}

/** Performs a real network check and updates the shared state. */
export function checkConnection(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(true);
  if (!probing) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 5000);
    probing = fetch(`${PROBE_URL}?probe=${Date.now()}`, { method: "HEAD", cache: "no-store", signal: ctrl.signal })
      .then((r) => r.ok || r.status < 500)
      .catch(() => false)
      .then((ok) => {
        clearTimeout(t);
        probing = null;
        set(ok);
        return ok;
      });
  }
  return probing;
}

/** Call when an app fetch fails: re-checks connectivity right away. */
export function reportFetchFailure(): void {
  void checkConnection();
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  online = navigator.onLine;
  window.addEventListener("online", () => void checkConnection());
  window.addEventListener("offline", () => set(false));
  if (!online) timer = setInterval(() => void checkConnection(), RETRY_MS);
}

function subscribe(cb: () => void) {
  start();
  listeners.add(cb);
  return () => listeners.delete(cb);
}

const getSnapshot = () => {
  start();
  return online;
};

/** `true` while the app can reach the network. Always `true` during server render. */
export function useOnline(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => true);
}
