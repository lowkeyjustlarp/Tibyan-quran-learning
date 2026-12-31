"use client";
import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, initializeFirestore, memoryLocalCache, persistentLocalCache, persistentMultipleTabManager, type Firestore } from "firebase/firestore";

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
