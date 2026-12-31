/**
 * Tests firestore.rules against a LOCAL Firestore emulator. Never touches a real project.
 *
 *   npx firebase-tools emulators:exec --only firestore --project demo-tibyan "npm run test:rules"
 *
 * (needs Java 25+; emulators:exec sets FIRESTORE_EMULATOR_HOST)
 */
import { readFileSync } from "node:fs";

const host = process.env.FIRESTORE_EMULATOR_HOST;
if (!host || !/^(127\.0\.0\.1|localhost|\[::1\]):\d+$/.test(host)) {
  console.error("Set FIRESTORE_EMULATOR_HOST to a local emulator, e.g. 127.0.0.1:8080.");
  process.exit(2);
}
const PROJECT = "demo-tibyan";
const ROOT = `http://${host}/v1/projects/${PROJECT}/databases/(default)/documents`;
const RULES = process.argv[2] ?? new URL("../firestore.rules", import.meta.url);
const COLLECTIONS = ["passages", "reviews", "bookmarks", "vocab", "vocabLists", "journal", "pathProgress", "customPaths", "sessions", "goals", "tutorChats", "mistakes"];

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
/** The emulator accepts unsigned tokens; the real service does not. */
function token(uid) {
  const now = Math.floor(Date.now() / 1000);
  return `${b64({ alg: "none", typ: "JWT" })}.${b64({ sub: uid, user_id: uid, iss: `https://securetoken.google.com/${PROJECT}`, aud: PROJECT, auth_time: now, iat: now, exp: now + 3600, firebase: { sign_in_provider: "password", identities: {} } })}.`;
}
const ADMIN = "owner"; // emulator-only token that bypasses rules, used to seed data

const value = (v) =>
  typeof v === "string" ? { stringValue: v } : typeof v === "number" ? { integerValue: String(v) } : Array.isArray(v) ? { arrayValue: { values: v.map(value) } } : { mapValue: { fields: fields(v) } };
const fields = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, value(v)]));

async function call(method, url, auth, body) {
  const res = await fetch(url, { method, headers: { "Content-Type": "application/json", ...(auth ? { Authorization: `Bearer ${auth}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  return { status: res.status, text };
}
const read = (auth, path) => call("GET", `${ROOT}/${path}`, auth);
const write = (auth, path, data) => call("PATCH", `${ROOT}/${path}`, auth, { fields: fields(data) });
const remove = (auth, path) => call("DELETE", `${ROOT}/${path}`, auth);
const query = (auth, parent, from) => call("POST", `${ROOT}${parent ? `/${parent}` : ""}:runQuery`, auth, { structuredQuery: { from: [from] } });

let passed = 0;
const failures = [];
async function expectAccess(allowed, name, promise) {
  const { status, text } = await promise;
  const denied = status === 403 || /PERMISSION_DENIED/.test(text);
  const ok = allowed ? status >= 200 && status < 300 && !denied : denied;
  if (ok) passed++;
  else failures.push(`${name}: expected ${allowed ? "allowed" : "denied"}, got HTTP ${status} ${text.slice(0, 160).replace(/\s+/g, " ")}`);
}
const allow = (n, p) => expectAccess(true, n, p);
const deny = (n, p) => expectAccess(false, n, p);

const loaded = await call("PUT", `http://${host}/emulator/v1/projects/${PROJECT}:securityRules`, ADMIN, { rules: { files: [{ name: "firestore.rules", content: readFileSync(RULES, "utf8") }] } });
if (loaded.status !== 200) {
  console.error("The rules did not compile:", loaded.text);
  process.exit(1);
}
await call("DELETE", `http://${host}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, ADMIN);

const alice = token("alice");
const bob = token("bob");
const profile = { prefs: { displayName: "A" }, createdAt: "2026-01-01", updatedAt: "2026-01-01" };
await write(ADMIN, "users/alice", profile);
for (const c of COLLECTIONS) await write(ADMIN, `users/alice/${c}/r1`, { id: "r1", body: "private" });
await write(ADMIN, "users/alice/secret/r1", { id: "r1" });

// Owner
await allow("owner reads own profile", read(alice, "users/alice"));
await allow("owner updates own profile", write(alice, "users/alice", profile));
await allow("new learner creates own profile", write(bob, "users/bob", profile));
for (const c of COLLECTIONS) {
  await allow(`owner reads ${c}`, read(alice, `users/alice/${c}/r1`));
  await allow(`owner lists ${c}`, query(alice, "users/alice", { collectionId: c }));
  await allow(`owner creates ${c}`, write(alice, `users/alice/${c}/r2`, { id: "r2" }));
  await allow(`owner updates ${c}`, write(alice, `users/alice/${c}/r2`, { id: "r2", note: "x" }));
  await allow(`owner deletes ${c}`, remove(alice, `users/alice/${c}/r2`));
}

// Another signed-in learner, and nobody signed in
for (const [who, auth] of [["other learner", bob], ["signed-out visitor", null]]) {
  await deny(`${who} reads profile`, read(auth, "users/alice"));
  await deny(`${who} overwrites profile`, write(auth, "users/alice", profile));
  await deny(`${who} deletes profile`, remove(auth, "users/alice"));
  await deny(`${who} lists all learners`, query(auth, "", { collectionId: "users" }));
  for (const c of COLLECTIONS) {
    await deny(`${who} reads ${c}`, read(auth, `users/alice/${c}/r1`));
    await deny(`${who} lists ${c}`, query(auth, "users/alice", { collectionId: c }));
    await deny(`${who} queries every learner's ${c}`, query(auth, "", { collectionId: c, allDescendants: true }));
    await deny(`${who} creates ${c}`, write(auth, `users/alice/${c}/evil`, { id: "evil" }));
    await deny(`${who} updates ${c}`, write(auth, `users/alice/${c}/r1`, { id: "r1", body: "changed" }));
    await deny(`${who} deletes ${c}`, remove(auth, `users/alice/${c}/r1`));
  }
}

// Data the owner may not store
await deny("extra profile field (e.g. a role)", write(alice, "users/alice", { ...profile, role: "admin" }));
await deny("profile without a prefs map", write(alice, "users/alice", { ...profile, prefs: "x" }));
await deny("unknown collection: write", write(alice, "users/alice/secret/r2", { id: "r2" }));
await deny("unknown collection: read", read(alice, "users/alice/secret/r1"));
await deny("nested below a record", write(alice, "users/alice/journal/r1/deep/x", { id: "x" }));
await deny("top-level collection", write(alice, "admins/alice", { id: "alice" }));
await deny("id that differs from the document", write(alice, "users/alice/journal/r3", { id: "other" }));
await deny("record without an id", write(alice, "users/alice/journal/r3", { title: "x" }));
await allow("title at the limit", write(alice, "users/alice/journal/r3", { id: "r3", title: "x".repeat(300) }));
await deny("title over the limit", write(alice, "users/alice/journal/r3", { id: "r3", title: "x".repeat(301) }));
await deny("body over the limit", write(alice, "users/alice/journal/r3", { id: "r3", body: "x".repeat(50001) }));
await deny("title that is not text", write(alice, "users/alice/journal/r3", { id: "r3", title: 5 }));
await deny("too many chat messages", write(alice, "users/alice/tutorChats/r3", { id: "r3", messages: Array(201).fill("x") }));

// Denied attempts must not have changed anything
const after = await read(ADMIN, "users/alice/journal/r1");
if (/"private"/.test(after.text)) passed++;
else failures.push("alice's journal entry changed after denied writes");

console.log(`Firestore rules: ${passed} passed, ${failures.length} failed`);
for (const f of failures.slice(0, 20)) console.log(`  ✗ ${f}`);
process.exitCode = failures.length ? 1 : 0;
