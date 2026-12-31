import { describe, expect, it } from "vitest";
import { LocalStore, MemoryStorage } from "@/lib/data/localStore";
import { defaultPreferences } from "@/lib/data/types";

describe("LocalStore (guest mode)", () => {
  it("round-trips profile and records, isolated by prefix", async () => {
    const storage = new MemoryStorage();
    const a = new LocalStore(storage, "a");
    const b = new LocalStore(storage, "b");
    await a.saveProfile({ prefs: defaultPreferences(), createdAt: "x", updatedAt: "x" });
    await a.put("bookmarks", { id: "2:255", surah: 2, ayah: 255, note: "", createdAt: "x" });
    await a.put("bookmarks", { id: "2:255", surah: 2, ayah: 255, note: "updated", createdAt: "x" });
    const data = await a.loadAll();
    expect(data.bookmarks).toHaveLength(1);
    expect(data.bookmarks[0].note).toBe("updated");
    expect((await b.loadAll()).bookmarks).toHaveLength(0);
    await a.remove("bookmarks", "2:255");
    expect((await a.loadAll()).bookmarks).toHaveLength(0);
    expect(a.hasData()).toBe(true);
    await a.clearAll();
    expect(a.hasData()).toBe(false);
  });

  it("ignores corrupt data instead of crashing", async () => {
    const storage = new MemoryStorage();
    storage.setItem("p.passages", "{not json");
    expect((await new LocalStore(storage, "p").loadAll()).passages).toEqual([]);
  });
});
