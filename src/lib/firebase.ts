"use client";
import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { clearIndexedDbPersistence, getFirestore, initializeFirestore, memoryLocalCache, persistentLocalCache, persistentMultipleTabManager, terminate, waitForPendingWrites, type Firestore } from "firebase/firestore";

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(config.apiKey && config.authDomain && config.projectId && config.appId);

let app: FirebaseApp | null = null;

function firebaseApp(): FirebaseApp {
  if (!isFirebaseConfigured) throw new Error("Firebase is not configured. See README → Accounts.");
  if (!app) app = getApps().length ? getApp() : initializeApp(config);
  return app;
}

export const firebaseAuth = (): Auth => getAuth(firebaseApp());
let db: Firestore | null = null;

/**
 * Firestore with an IndexedDB-backed local cache shared across tabs, so account
 * progress can be read and written offline and is synchronised automatically
 * when the connection returns. Falls back to an in-memory cache when
 * IndexedDB persistence is unavailable (e.g. some private-browsing modes).
 */
export function firestore(): Firestore {
  if (db) return db;
  const a = firebaseApp();
  try {
    db = initializeFirestore(a, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  } catch (e) {
    console.warn("[tibyan] Firestore offline persistence unavailable, using memory cache", e);
    try {
      db = initializeFirestore(a, { localCache: memoryLocalCache() });
    } catch {
      // Already initialised elsewhere (e.g. hot reload): reuse that instance.
      db = getFirestore(a);
    }
  }
  return db;
}

/** True when every local change reached the server within `ms`. Call while still signed in. */
export async function accountIsSynced(ms = 4000): Promise<boolean> {
  if (!db) return true;
  return Promise.race([
    waitForPendingWrites(db).then(
      () => true,
      () => false,
    ),
    new Promise<boolean>((r) => setTimeout(() => r(false), ms)),
  ]);
}

/**
 * Removes the signed-out account's cached journal, progress and other records from this
 * browser, so the next person using the device cannot read them. Call after signing out.
 */
export async function clearAccountCache(): Promise<void> {
  if (!db) return;
  const old = db;
  db = null;
  try {
    await terminate(old);
    await clearIndexedDbPersistence(old);
  } catch (e) {
    // Another open TIBYAN tab still holds the cache.
    console.warn("[tibyan] Could not clear the local account cache", e);
  }
}
