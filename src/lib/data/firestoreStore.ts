"use client";
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, waitForPendingWrites, writeBatch, type Firestore } from "firebase/firestore";
import { registerPendingWaiter, trackWrite } from "@/lib/offline/syncState";
import { COLLECTIONS, emptyUserData, type CollectionName, type Collections, type Profile, type UserData } from "./types";
import { toPlain, type UserStore } from "./store";

/**
 * Layout: users/{uid}                    → profile document
 *         users/{uid}/{collection}/{id}  → one document per record
 * firestore.rules only lets the signed-in owner read or write these paths.
 *
 * Offline: Firestore runs with a persistent local cache (src/lib/firebase.ts).
 * put/remove/saveProfile resolve as soon as the write is queued locally — the
 * server acknowledgement only arrives after reconnection, and awaiting it would
 * stall the UI offline. Later server rejections go to `onError`.
 */
export class FirestoreStore implements UserStore {
  readonly kind = "firestore" as const;
  /** Called when a queued write is later rejected by the server (e.g. permission denied). */
  onError: ((e: unknown) => void) | null = null;

  constructor(private db: Firestore, private uid: string) {
    registerPendingWaiter(() => this.pendingWrites());
  }

  /** Resolves once every write queued so far (including from earlier offline sessions) reached the server. */
  pendingWrites(): Promise<void> {
    return waitForPendingWrites(this.db);
  }

  /** Detaches this store from the global sync status (e.g. on sign-out). */
  dispose() {
    registerPendingWaiter(null);
  }

  /**
   * `write()` starts the write synchronously (validation errors still throw
   * here) and hands back the server-acknowledgement promise, which we only track.
   */
  private queue(write: () => Promise<void>): Promise<void> {
    const ack = write();
    trackWrite(ack);
    ack.catch((e) => {
      console.error("[tibyan] queued write rejected by the server", e);
      this.onError?.(e);
    });
    return Promise.resolve();
  }

  async loadProfile(): Promise<Profile | null> {
    const snap = await getDoc(doc(this.db, "users", this.uid));
    return snap.exists() ? (snap.data() as Profile) : null;
  }

  saveProfile(profile: Profile) {
    return this.queue(() => setDoc(doc(this.db, "users", this.uid), toPlain(profile)));
  }

  async loadAll(): Promise<UserData> {
    const data = emptyUserData();
    await Promise.all(
      COLLECTIONS.map(async (c) => {
        const snap = await getDocs(collection(this.db, "users", this.uid, c));
        (data[c] as unknown[]) = snap.docs.map((d) => d.data());
      }),
    );
    return data;
  }

  put<C extends CollectionName>(c: C, item: Collections[C]) {
    return this.queue(() => setDoc(doc(this.db, "users", this.uid, c, (item as { id: string }).id), toPlain(item)));
  }

  remove(c: CollectionName, id: string) {
    return this.queue(() => deleteDoc(doc(this.db, "users", this.uid, c, id)));
  }

  /** Bulk import, e.g. moving guest progress into a new account. */
  async importAll(data: UserData, profile: Profile | null) {
    const writes: [CollectionName, { id: string }][] = [];
    for (const c of COLLECTIONS) for (const item of data[c] as { id: string }[]) writes.push([c, item]);
    for (let i = 0; i < writes.length; i += 400) {
      const batch = writeBatch(this.db);
      for (const [c, item] of writes.slice(i, i + 400)) batch.set(doc(this.db, "users", this.uid, c, item.id), toPlain(item));
      await batch.commit();
    }
    if (profile) await this.saveProfile(profile);
  }

  async clearAll() {
    for (const c of COLLECTIONS) {
      const snap = await getDocs(collection(this.db, "users", this.uid, c));
      for (let i = 0; i < snap.docs.length; i += 400) {
        const batch = writeBatch(this.db);
        snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    }
    await deleteDoc(doc(this.db, "users", this.uid));
  }
}
