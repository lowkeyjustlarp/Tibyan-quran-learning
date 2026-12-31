"use client";
import { useSyncExternalStore } from "react";

/**
 * Tracks account (Firestore) writes that have been applied locally but not yet
 * acknowledged by the server, so the UI can say "Syncing…" honestly.
 * Guest mode never registers anything here: its data only lives on the device.
 */
let pending = 0;
let waiter: (() => Promise<void>) | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Counts a server acknowledgement promise until it settles. */
export function trackWrite(p: Promise<unknown>): void {
  pending++;
  emit();
  const done = () => {
    pending = Math.max(0, pending - 1);
    emit();
  };
  p.then(done, done);
}

/** The active account store registers how to wait for every queued write (including ones persisted from earlier sessions). */
export function registerPendingWaiter(fn: (() => Promise<void>) | null): void {
  waiter = fn;
  emit();
}

export function hasSyncedStore(): boolean {
  return waiter !== null;
}

/** Resolves when all queued account writes reached the server (immediately for guests). */
export function waitForSync(): Promise<void> {
  return waiter ? waiter() : Promise.resolve();
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

export function usePendingWrites(): number {
  return useSyncExternalStore(subscribe, () => pending, () => 0);
}

export function useHasSyncedStore(): boolean {
  return useSyncExternalStore(subscribe, () => waiter !== null, () => false);
}
