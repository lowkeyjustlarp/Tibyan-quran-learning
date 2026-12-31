import type { CollectionName, Collections, Profile, UserData } from "./types";

/**
 * Storage contract for one learner's private data. Implementations:
 *  - LocalStore: guest mode, data stays in this browser (localStorage)
 *  - FirestoreStore: signed-in accounts, protected by firestore.rules
 */
export interface UserStore {
  readonly kind: "local" | "firestore";
  loadProfile(): Promise<Profile | null>;
  saveProfile(profile: Profile): Promise<void>;
  loadAll(): Promise<UserData>;
  put<C extends CollectionName>(collection: C, item: Collections[C]): Promise<void>;
  remove(collection: CollectionName, id: string): Promise<void>;
  /** Deletes every record for this learner. */
  clearAll(): Promise<void>;
}

/** Firestore rejects `undefined`; JSON round-tripping also strips functions and class instances. */
export const toPlain = <T>(v: T): T => JSON.parse(JSON.stringify(v));
