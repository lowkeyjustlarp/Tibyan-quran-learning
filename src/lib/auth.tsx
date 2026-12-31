"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  createUserWithEmailAndPassword,
  deleteUser,
  getAdditionalUserInfo,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as fbSignOut,
  updateProfile,
  type Auth,
} from "firebase/auth";
import { accountIsSynced, clearAccountCache, firebaseAuth, isFirebaseConfigured } from "@/lib/firebase";
import { msg } from "@/lib/messages";
import { uiMessages } from "@/messages/ui";
import { authMessages } from "@/messages/auth";

export type AuthStatus = "loading" | "signedOut" | "guest" | "user";

export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
}

interface AuthContextValue {
  status: AuthStatus;
  user: AuthUser | null;
  firebaseEnabled: boolean;
  enterGuest(): void;
  signUp(email: string, password: string, name: string): Promise<void>;
  signIn(email: string, password: string): Promise<void>;
  /** Loads Google's sign-in helper. Do this before the click; see googleSignInReady. */
  prepareGoogle(): Promise<void>;
  /** Opens Google's sign-in window; creates the account on first use. */
  signInWithGoogle(): Promise<{ isNew: boolean }>;
  resetPassword(email: string): Promise<void>;
  signOut(): Promise<void>;
  deleteAccount(): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const GUEST_KEY = "tibyan.session";

/** Maps Firebase error codes to messages a learner can act on, in the given interface language. */
export function authErrorMessage(e: unknown, lang: string = "en"): string {
  const code = (e as { code?: string })?.code ?? "";
  const map: Record<string, AuthErrorKey> = {
    "auth/invalid-email": "errInvalidEmail",
    "auth/email-already-in-use": "errEmailInUse",
    "auth/weak-password": "errWeakPassword",
    "auth/invalid-credential": "errCredentials",
    "auth/user-not-found": "errCredentials",
    "auth/wrong-password": "errCredentials",
    "auth/too-many-requests": "errTooMany",
    "auth/network-request-failed": "errNetwork",
    "auth/requires-recent-login": "errRecentLogin",
    "auth/operation-not-allowed": "errNotAllowed",
    "auth/popup-blocked": "errPopupBlocked",
    "auth/internal-error": "errGoogleLoad",
    "auth/web-storage-unsupported": "errGoogleLoad",
    "auth/popup-closed-by-user": "errGoogleClosed",
    "auth/user-cancelled": "errGoogleClosed",
    "auth/unauthorized-domain": "errDomain",
    "auth/account-exists-with-different-credential": "errOtherMethod",
  };
  const key = map[code];
  if (key) return msg(authMessages, lang, key);
  return e instanceof Error ? e.message : msg(authMessages, lang, "errGeneric");
}
type AuthErrorKey = "errInvalidEmail" | "errEmailInUse" | "errWeakPassword" | "errCredentials" | "errTooMany" | "errNetwork" | "errRecentLogin" | "errNotAllowed" | "errPopupBlocked" | "errGoogleLoad" | "errGoogleClosed" | "errDomain" | "errOtherMethod";

/**
 * Loads the helper Firebase needs before it can open Google's window. On desktop Firebase starts
 * this only after the click; when it takes more than a few seconds the browser no longer ties the
 * window to that click and blocks it. Firebase has no public call for this, so if a later version
 * renames these internals we simply fall back to loading on click.
 */
async function googleSignInReady(auth: Auth): Promise<void> {
  await auth.authStateReady();
  const resolver = (auth as Auth & { _popupRedirectResolver?: { _initialize?(a: Auth): Promise<unknown> } })._popupRedirectResolver;
  await resolver?._initialize?.(auth);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    const guest = () => (localStorage.getItem(GUEST_KEY) === "guest" ? "guest" : "signedOut");
    if (!isFirebaseConfigured) {
      // localStorage is only readable after mount.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStatus(guest());
      return;
    }
    return onAuthStateChanged(firebaseAuth(), (u) => {
      if (u) {
        localStorage.removeItem(GUEST_KEY);
        setUser({ uid: u.uid, email: u.email, displayName: u.displayName });
        setStatus("user");
      } else {
        setUser(null);
        setStatus(guest());
      }
    });
  }, []);

  const enterGuest = useCallback(() => {
    localStorage.setItem(GUEST_KEY, "guest");
    setStatus("guest");
  }, []);

  const signUp = useCallback(async (email: string, password: string, name: string) => {
    const cred = await createUserWithEmailAndPassword(firebaseAuth(), email, password);
    if (name) await updateProfile(cred.user, { displayName: name });
    setUser({ uid: cred.user.uid, email: cred.user.email, displayName: name || null });
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(firebaseAuth(), email, password);
  }, []);

  const prepareGoogle = useCallback(() => googleSignInReady(firebaseAuth()), []);

  const signInWithGoogle = useCallback(async () => {
    const provider = new GoogleAuthProvider();
    // Always let people choose, so shared devices don't silently reuse the last Google account.
    provider.setCustomParameters({ prompt: "select_account" });
    const cred = await signInWithPopup(firebaseAuth(), provider);
    return { isNew: getAdditionalUserInfo(cred)?.isNewUser ?? false };
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    await sendPasswordResetEmail(firebaseAuth(), email);
  }, []);

  const signOut = useCallback(async () => {
    localStorage.removeItem(GUEST_KEY);
    const hadAccount = isFirebaseConfigured && !!firebaseAuth().currentUser;
    // Changes made offline exist only in the cache: keep it if they have not been uploaded yet.
    const synced = hadAccount && (await accountIsSynced());
    if (hadAccount) await fbSignOut(firebaseAuth());
    setUser(null);
    setStatus("signedOut");
    if (synced) await clearAccountCache();
  }, []);

  const deleteAccount = useCallback(async () => {
    const u = firebaseAuth().currentUser;
    if (!u) throw new Error(msg(uiMessages, document.documentElement.lang, "notSignedIn"));
    await deleteUser(u);
    setUser(null);
    setStatus("signedOut");
    await clearAccountCache();
  }, []);

  const value = useMemo(
    () => ({ status, user, firebaseEnabled: isFirebaseConfigured, enterGuest, signUp, signIn, prepareGoogle, signInWithGoogle, resetPassword, signOut, deleteAccount }),
    [status, user, enterGuest, signUp, signIn, prepareGoogle, signInWithGoogle, resetPassword, signOut, deleteAccount],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
