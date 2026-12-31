import { COLLECTIONS, emptyUserData, type CollectionName, type Collections, type Profile, type UserData } from "./types";
import type { UserStore } from "./store";

export interface KVStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const PREFIX = "tibyan.guest.v1";

/** Guest-mode store. Everything stays in this browser only. */
export class LocalStore implements UserStore {
  readonly kind = "local" as const;
  constructor(private storage: KVStorage, private prefix = PREFIX) {}

  private key(name: string) {
    return `${this.prefix}.${name}`;
  }

  private read<T>(name: string, fallback: T): T {
    const raw = this.storage.getItem(this.key(name));
    if (!raw) return fallback;
    try {
      return JSON.parse(raw) as T;
    } catch {
      console.warn(`[tibyan] Ignoring unreadable local data for "${name}".`);
      return fallback;
    }
  }

  private write(name: string, value: unknown) {
    try {
      this.storage.setItem(this.key(name), JSON.stringify(value));
    } catch (e) {
      throw new Error(
        e instanceof DOMException && e.name === "QuotaExceededError"
          ? "This browser's storage is full. Export your data or create an account to keep learning."
          : "Could not save to this browser's storage.",
      );
    }
  }

  async loadProfile(): Promise<Profile | null> {
    return this.read<Profile | null>("profile", null);
  }

  async saveProfile(profile: Profile) {
    this.write("profile", profile);
  }

  async loadAll(): Promise<UserData> {
    const data = emptyUserData();
    for (const c of COLLECTIONS) (data[c] as unknown[]) = this.read<unknown[]>(c, []);
    return data;
  }

  async put<C extends CollectionName>(collection: C, item: Collections[C]) {
    const list = this.read<Collections[C][]>(collection, []);
    const i = list.findIndex((x) => (x as { id: string }).id === (item as { id: string }).id);
    if (i >= 0) list[i] = item;
    else list.push(item);
    this.write(collection, list);
  }

  async remove(collection: CollectionName, id: string) {
    const list = this.read<{ id: string }[]>(collection, []);
    this.write(
      collection,
      list.filter((x) => x.id !== id),
    );
  }

  async clearAll() {
    this.storage.removeItem(this.key("profile"));
    for (const c of COLLECTIONS) this.storage.removeItem(this.key(c));
  }

  hasData(): boolean {
    return this.storage.getItem(this.key("profile")) !== null;
  }
}

/** In-memory storage, used in tests and when localStorage is unavailable. */
export class MemoryStorage implements KVStorage {
  private m = new Map<string, string>();
  getItem(k: string) {
    return this.m.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, v);
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
}
