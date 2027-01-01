# TIBYAN

**Understand the Quran. Remember it for life.**

TIBYAN is a personal Quran learning platform: read verified text, memorise with five practice modes, keep passages alive with spaced repetition, study meaning through named translations and tafsir, build Arabic vocabulary, reflect privately, and (optionally) ask a source-grounded AI tutor.

Built with Next.js 16 (App Router, TypeScript), Tailwind CSS 4, Firebase Authentication + Cloud Firestore (optional), and the Google Gen AI SDK for Gemini (optional, server-side only).

### Learning features

* **Navigation by hub** — *Today*, then **Read** (Quran, Understand, Offline), **Learn** (Memorise, Pomodoro, Vocabulary, Paths, Tutor), **Review** (Revision, Weekly report, Progress) and **Journal**. Desktop shows a grouped sidebar; phones get a five-tab bottom bar (Today + the four hubs), a tab strip for the pages inside each hub, and Settings (with sign-out) in the header.
* **Continue learning** — the dashboard's main action resumes the exact passage and ayah you stopped at (or the next plan item). Beside it, **5-minute review** starts a focused session (`/revision?quick=1`).
* **Quick review** — `quickReviewSet` (`src/lib/srs.ts`) fills ~5 minutes: due passages by priority (overdue and mistake-heavy first), then not-yet-due passages with recent mistakes or a difficult/learning status. Reviewing early reschedules from today, and the UI says so.
* **Mistake tracking** — in practice and review, tap **Mark forgotten words** to mark words in the verified text (stored with the exact token and its position) or **Mark ayah as difficult**; wrong picks in missing-word mode and "Needed help" are recorded automatically. Marks made in a session can be undone. Recent mistakes (30-day window) raise a passage's priority in the revision queue, previously forgotten words are underlined, and **Progress → Recurring weak points** lists anything missed twice or more with Practise / Mark resolved. Data: `users/{uid}/mistakes/{s:a[:wN]}` (or localStorage for guests); logic in `src/lib/mistakes.ts`.
* **Recitation recording** — record yourself in Memorise and Revision, replay, play the reference recitation, or *Compare* (reference then yours). The microphone is requested only when you press Record. Recordings are stored in this browser's IndexedDB only — never uploaded, synced or exported — and can be deleted individually or all at once (Settings → Your recitation recordings). TIBYAN does **not** assess or score recitation.
* **Weekly report** (`/report`) — study time by day and activity, newly memorised ayahs, reviews completed and how they went, mistakes noted, and passages that needed care, for any past week; printable. Computed by `weeklyReport` in `src/lib/stats.ts` from stored sessions, reviews, passages and mistakes only.
* **Offline** — see *Offline support* below.
* **Quran Pomodoro** (`/focus`) — adjustable focus rounds and breaks for reading, memorising or revising. The clock keeps running across pages (small chip in the shell). Focus time is saved as a study session only while you are not on a page that records its own time, so nothing is counted twice. Settings and the running round live in this browser only. Logic: `src/lib/pomodoro.ts`.
* **Mushaf** (`/mushaf`) — the 604 pages of the Madinah mushaf, line for line: a two-page book on wide screens, one page on phones, with turning pages (buttons, ← →, swipe), four paper colours, recitation that follows along, a memorisation mode that blurs the text until you tap an ayah, and a copy for offline use. Code: `src/components/mushaf`, `src/lib/quran/mushaf.ts`, `src/app/mushaf.css`.
* **Connect the ayahs** (`/connect`) — a quiz that shows an ayah and asks which one follows, from saved passages, a surah or a juz. Wrong answers become weak points for revision. Logic: `src/lib/connect.ts`.
* **Ayah pictures** — save or share an ayah as an image (portrait, square, story), drawn on the device. The Arabic is never shortened; if it cannot fit at a readable size, no picture is made. Code: `src/lib/ayahCard.ts`.
* **Repeat a range and full screen** — in the mushaf, loop chosen ayahs 3, 5, 10, 20 or endless times, or read with nothing but the page on screen.
* **Quick jump** — Ctrl/⌘ K (or the search icon) opens `2:255`, a page, juz, surah or screen. Logic: `src/lib/quickJump.ts`.
* **Khatam tracker** — mark mushaf pages as read, choose how many days you want, and see today's share and a map of the 30 juz. Stored in the profile preferences, so no new Firestore rules are needed. Logic: `src/lib/khatam.ts`.
* **Reminders** — optional (Settings → Reminders): a daily time, browser notifications (permission asked only when you press *Allow notifications*), an in-app banner fallback, and a downloadable `.ics` calendar event that repeats daily. Skipped on days you already studied. Limitations: without a push server, browser notifications only arrive while TIBYAN is open in a tab or the installed app is running; the calendar option works with the browser closed; iOS needs TIBYAN added to the Home Screen for web notifications.
* **Reduce motion** — a Settings switch (in addition to the device setting) that stops animations, the 3D scene's movement and decorative effects.

### Look & feel

* **Cinematic landing** — letterbox opening, a real-time 3D (three.js / WebGL) gold star inside turning astrolabe rings with light-dust, a draggable 3D ring of the Juz ʿAmma surahs, scroll-driven scenes and a progress line. Falls back to an SVG star without WebGL and goes still for "reduce motion".
* **Cinema mode** — full-screen, one-ayah-at-a-time reading over an ambient scene, synced to the recitation (← → Space T Esc).
* **13 themes** × light/dark/auto (Settings or the ✦ menu):
  * *Heritage* — Emerald, Midnight, Desert, Amethyst, Ocean, Rose dusk, Charcoal, Sunrise.
  * *Modern* — Terminal (coder green, monospace, grid), Neon (synthwave, grotesk font), Paper (newsprint serif), Sakura (pastel), Arctic (polar blues). Modern themes also swap fonts, the glow colour and the background motif (`src/app/themes.css`).
* **20 interface languages** — English, Bahasa Indonesia, العربية, اردو, Türkçe, Bahasa Melayu, Français, Español, Русский, Deutsch, Nederlands, Português, Bosanski, Kiswahili, فارسی, हिन्दी, বাংলা, 简体中文, 日本語, 한국어 (Arabic, Urdu and Persian are right-to-left). The first eight are bundled in `src/messages/*.ts`; the others live in `src/messages/locales/{lang}.json` and are downloaded only when chosen (`src/lib/locales.ts`). Each language brings its own default Quran translation; the tutor can answer in any of them. Word-by-word meanings exist in English, Indonesian, Urdu, Turkish, Persian, Hindi and Bengali and fall back to English otherwise. Public pages read the language from a `tibyan.lang` cookie so they render translated on the server. To add a language, add it to `src/lib/languages.ts`; TypeScript and `tests/languages.test.ts` list what is missing.
* **40 Quran translations** — at least two per language, each with a named translator or publisher. Exceptions: Korean and Malay have one, because no second edition with a known translator was available from these sources; the Arabic interface shows an English translation by default. Translators' footnotes are shown where the source provides them.
* **8 text styles** — Formal, Friendly, Casual/Gaul, Gen Alpha, Chronically online, Poetic, Pirate-ish, Zen. They change interface wording and how the AI tutor talks; Quranic text, translations and tafsir are never restyled, and the tutor stays fully respectful about Allah, the Prophet, the Quran and scholars in every style.
* Branded loading animation, custom error screens (`error.tsx`, `global-error.tsx`) and 404 pages, page transitions and 3D tilt cards.
* **Installable on phones** (web app manifest + icons): open the deployed site, then *Add to Home Screen* (iOS Safari) or *Install app* (Android Chrome).

---

## Quick start

```bash
npm install
npm run dev          # http://localhost:3000
```

That's all you need for a fully working app in **guest mode**: every learning feature works and progress is kept in the browser's localStorage. Accounts and the AI tutor are optional add-ons (below).

Other scripts:

| Command | What it does |
| --- | --- |
| `npm run build` / `npm start` | Production build / serve |
| `npm test` | Unit tests (Vitest): scheduler, plan, stats, weekly report, mistakes & quick review, practice, search, storage, paths, tutor, reminders, recordings, offline helpers, languages |
| `npm run test:rules` | Firestore rules tests against a local emulator (Java 25+) |
| `npm run data:translations` | Re-download the additional translations (optionally: `-- <id> …`) |
| `npm run lint` | ESLint (incl. React Compiler rules) |
| `npm run typecheck` | TypeScript |
| `npm run data:mushaf` | Rebuild the mushaf pages (run after `data:quran`) |
| `npm run data:quran` | Re-generate the verified Quran snapshot in `public/quran-data` |

> **Behind a TLS-inspecting proxy / antivirus?** If word-by-word or tafsir shows "unavailable (fetch failed)" and the server log says `unable to verify the first certificate`, start Node with your system's certificates: `NODE_OPTIONS=--use-system-ca npm run dev` (PowerShell: `$env:NODE_OPTIONS="--use-system-ca"; npm run dev`).

---

## Content sources & integrity

TIBYAN never generates or alters scripture. Every piece of content shows where it came from.

| Content | Source | How it's loaded |
| --- | --- | --- |
| Arabic text (Uthmani, Hafs) | [Tanzil Project](https://tanzil.net) via [AlQuran Cloud API](https://alquran.cloud/api) | Static snapshot in `public/quran-data` |
| Mushaf page and line layout | Madinah mushaf (King Fahd Complex, 1405H edition) via Quran.com API | Static snapshot in `public/quran-data/mushaf`, built by `scripts/build-mushaf.mjs`. Only the positions come from there; the words are copied from the Tanzil snapshot, and the script stops if any word does not match |
| Translations | 8 bundled in each surah file; 32 more in `public/quran-data/tr/{id}/{surah}.json`, loaded only when chosen. The full list with translators, publisher and version is in `src/lib/quran/sources.ts` and on `/about` | [Tanzil](https://tanzil.net/trans/) via AlQuran Cloud, [QuranEnc.com](https://quranenc.com), Quran.com API; fetched by `scripts/fetch-translations.mjs`, which stops if an ayah is missing |
| Transliteration | Tanzil (`en.transliteration`) | Same snapshot |
| Recitation audio | Islamic Network CDN (Alafasy, Husary, Minshawi, Abdul Basit, Maher Al-Muaiqly) | Streamed per ayah |
| Word-by-word meanings | Quran.com API (Quran Foundation) | Live via `/api/content/words` (cached) |
| Tafsir | Ibn Kathir (Abridged, EN), Tazkirul Quran (EN), Al-Muyassar (AR) via Quran.com API; Jalalayn (ID) via AlQuran Cloud | Live via `/api/content/tafsir` (cached) |

* `scripts/fetch-quran-data.mjs` copies text verbatim and validates 114 surahs / 6,236 ayahs. Its only structural step: AlQuran Cloud prefixes the Basmala to ayah 1 of surahs 2–114 (except 9); the script moves those exact words into a `basmala` field shown as a header, because the Basmala is not part of those ayahs in Hafs numbering.
* QuranEnc.com allows republishing if the text is not changed and the publisher, source and version are named; Tanzil's translations are for non-commercial use. The only edits made to translations are removing markup, line breaks and an ayah number repeated in front of the text.
* The Tanzil text licence permits verbatim redistribution with attribution; keep the attribution visible. Check each provider's terms before commercial use — some translations are licensed for non-commercial use only.
* Practice modes only *hide* original tokens; they never change them (tested in `tests/practice.test.ts`).
* Historical context ("occasions of revelation") and related-ayah cross-references are **not** shown because no verified dataset is configured; the UI says so instead of guessing.
* Word roots are not shown for the same reason.

To swap providers, implement `QuranTextProvider` (`src/lib/quran/client.ts`) or change the fetchers in `src/lib/server/content.ts`.

---

## Accounts (Firebase) — optional

Without Firebase, `/login` and `/signup` clearly say accounts aren't configured and offer guest mode.

1. Create a project at <https://console.firebase.google.com>, add a **Web app**.
2. **Authentication → Sign-in method →** enable **Email/Password** and **Google** (choose a support email). Both are offered on `/login` and `/signup`.
3. **Firestore Database →** create a database (production mode).
4. Copy `.env.example` to `.env.local` and fill the `NEXT_PUBLIC_FIREBASE_*` values from the web app config. (These are public identifiers, not secrets; security comes from the rules.)
5. Deploy the security rules:
   ```bash
   npm i -g firebase-tools
   firebase login
   firebase use --add            # pick your project
   firebase deploy --only firestore:rules
   ```
6. Restart `npm run dev`.

When someone signs up in a browser that has guest progress, they can move it into their account.

### Data model (Firestore)

```
users/{uid}                         profile: { prefs, createdAt, updatedAt }
users/{uid}/passages/{s:from-to}    memorisation status, confidence, resume point, SRS state
users/{uid}/reviews/{id}            review log (rating, intervals, next due)
users/{uid}/bookmarks/{s:a}
users/{uid}/vocab/{id}              word, meaning + source, ayah link, lists, SRS state
users/{uid}/vocabLists/{id}
users/{uid}/journal/{id}            private reflections (linked ayah, vocab, sessions)
users/{uid}/pathProgress/{pathId}
users/{uid}/customPaths/{id}
users/{uid}/sessions/{id}           study sessions (type, range, minutes) — source of all statistics
users/{uid}/goals/{id}
users/{uid}/tutorChats/{id}
users/{uid}/mistakes/{s:a | s:a:wN}  forgotten words / difficult ayahs: count, recent dates, exact token
```

`firestore.rules` restricts every path to the signed-in owner, whitelists collection names, checks document ids and caps text sizes. Everything else is denied. The app loads each collection once per session and then writes through, to keep reads low.

Guest mode uses the same interface (`UserStore`) backed by localStorage (`src/lib/data/localStore.ts`).

Firestore uses a persistent local cache (IndexedDB, multi-tab). Writes resolve as soon as they are queued locally, so the app keeps working offline; Firestore syncs them when the connection returns, and a later server rejection is shown as a "Not saved" message. Remember to deploy the updated `firestore.rules` (it now allows the `mistakes` collection).

## Offline support

* **Service worker** (`public/sw.js`, registered by `src/components/offline/ServiceWorkerRegistrar.tsx`) — **production builds only** (`npm run build && npm start`, or a deployment); it never runs under `next dev`. Build assets are cache-first; `/quran-data/*.json` is cache-first, so any surah opened online is readable offline; page navigations are network-first (3.5 s timeout) with the last good copy served offline, or a small offline page linking to what is available. React Server Component requests, `/api/*` and non-GET requests are never cached. `next.config.ts` serves `/sw.js` with `no-cache` and `Service-Worker-Allowed: /`.
* **Downloads** (`src/lib/offline/downloads.ts`, the *Offline* page and the *Download for offline* button on each surah) — saves the surah text, its page and the assets it needs, optionally the recitation, and requests persistent storage. *Download everything I'm reviewing* fetches every surah in your passages. Downloaded surahs show an "Offline" badge.
* **Status** — the header/sidebar pill shows when you're offline and when account changes are waiting to sync; connectivity is confirmed with a lightweight HEAD probe, not only `navigator.onLine`.
* **What works offline**: downloaded (or previously opened) surahs, memorisation practice and revision of those passages, journal, vocabulary flashcards, progress saved on the device. **Needs a connection**: AI tutor, word-by-word, tafsir, sign-in, recitation that wasn't downloaded.
* **Limitations**: recitation comes from a CDN without CORS headers, so it's cached as opaque responses — sizes are unknown, browsers may count them heavily against storage, and some browsers may not play cached audio. Pages you have never opened or downloaded aren't available offline. Browsers may evict downloads under storage pressure.

---

## AI tutor (Gemini) — optional

1. Get a key at <https://aistudio.google.com/apikey>.
2. In `.env.local` (or your host's environment) set:
   ```
   GEMINI_API_KEY=...
   GEMINI_MODEL=gemini-3.5-flash-lite,gemini-3.6-flash,gemini-3.5-flash   # tried in order
   TUTOR_RATE_LIMIT=20                                                 # per IP per 10 min
   ```
   Check current model ids at <https://ai.google.dev/gemini-api/docs/models> and adjust `GEMINI_MODEL`.
3. Restart. `GET /api/tutor` reports `aiAvailable: true`.

How it stays grounded (`src/app/api/tutor/route.ts`, `src/lib/tutor/*`):

* The key is only read on the server; it is never sent to the browser.
* For a passage question, the **server** loads the Arabic + translation from the local snapshot and fetches tafsir and word meanings itself — client-supplied scripture is never trusted.
* The system instruction forbids inventing verses, hadith, citations or scholarly quotes; requires labelling scripture vs translation vs tafsir vs AI explanation; asks it to say when sources are insufficient and to recommend a qualified teacher; and forbids rulings.
* Requests are validated with zod (message ≤ 2,000 chars, ≤ 12 messages, body size cap) and rate-limited per IP. Errors (missing key, unknown model, quota, auth, network, empty/blocked answer) return clear messages.
* Journal text is sent only when the learner explicitly attaches an entry.
* Without a key, the tutor page offers a clearly labelled **limited study mode**: study cards, deterministic revision questions from verified text, vocabulary drills and the daily plan.

> The in-memory rate limiter is per server instance (best-effort on serverless). For stronger limits, back it with a shared store (e.g. Redis/Upstash) and verify Firebase ID tokens on the route.

---

## Security

* **Your data:** the browser talks to Firestore directly, so `firestore.rules` is the authorization layer: only the signed-in owner can read or write `users/{uid}`. There is no server route that returns account data. Republish the rules whenever they change.
* **Pages:** `src/proxy.ts` sends a Content-Security-Policy with a fresh script nonce per page (`src/lib/server/csp.ts`). Add new third-party hosts there. `next.config.ts` sets the other headers.
* **Tutor:** the Gemini key stays on the server. Requests from other websites, wrong content types and oversized bodies are rejected; limits apply per address (`TUTOR_RATE_LIMIT`) and for everyone together (`TUTOR_GLOBAL_LIMIT`), both per server instance. Answers are rendered as text, never HTML. Prompt injection cannot be ruled out, so the model has no tools and no access to other learners' data.
* **Shared devices:** signing out removes the account's cached data from the browser once all changes have synced. If changes are still waiting, or another TIBYAN tab is open, the cache is kept. Recitation recordings and guest progress belong to the browser, not the account, and stay.
* `tests/security.test.ts` covers redirects, CSP, request checks and rate limiting. `npm run test:rules` checks `firestore.rules` (account isolation, allowed collections, size limits) against a local emulator; it needs Java 25+ — see the header of `scripts/test-firestore-rules.mjs`.

---

## Deploying (Vercel)

1. Push the repository to GitHub and import it at <https://vercel.com/new> (framework: Next.js, defaults are fine).
2. Add environment variables from `.env.example` (Firebase vars if you use accounts; `GEMINI_API_KEY` etc. if you use the tutor). Mark `GEMINI_API_KEY` as a secret and **never** prefix it with `NEXT_PUBLIC_`.
3. Deploy. In Firebase **Authentication → Settings → Authorized domains**, add your Vercel domain.
   The deployed HTTPS URL works on any phone, tablet or computer browser, and can be installed to the home screen.
4. Deploy `firestore.rules` with the Firebase CLI as above.
5. Link previews, `robots.txt` and `sitemap.xml` use the Vercel production domain automatically. On another host, set `SITE_URL` (e.g. `https://example.com`) **before building**.

`NEXT_PUBLIC_*` values and `SITE_URL` are read at build time, so redeploy after changing them. The tutor is open to any visitor and spends your Gemini quota; set a quota or budget limit in Google AI Studio / Cloud before sharing the site widely.

`next.config.ts` bundles `public/quran-data/surah/**` with the tutor function so it can read verified text at runtime.

---

## Architecture

```
src/
  app/
    page.tsx                 cinematic landing (server component; reads verified ayahs at build)
    (site)/about|privacy|contact
    login, signup, onboarding
    (app)/                   authenticated shell (guest or account)
      dashboard  quran  quran/[surah]  memorize  revision  understand
      tutor  vocabulary  journal  paths  progress  settings
    api/content/{words,tafsir}  api/tutor
  lib/
    quran/      types, sources (attribution), static provider, search, audio hook
    data/       domain types, UserStore interface, LocalStore, FirestoreStore, UserDataProvider
    srs.ts      spaced-repetition scheduler        plan.ts   daily plan generator
    stats.ts    statistics from stored activity    practice.ts  missing-word helpers
    paths.ts    built-in learning paths            tutor/    schema, prompt, rate limit
    auth.tsx    Firebase auth + guest mode         i18n.ts   EN / ID interface strings
  components/   ui primitives, app shell, quran, memorize, understand, vocabulary, journal, landing
tests/          Vitest unit tests
scripts/        fetch-quran-data.mjs
```

### Spaced repetition

Ratings: **difficult** (back tomorrow, lapse, ease −0.2), **challenging** (×1.2, ease −0.15), **good** (1 → 3 days, then × ease), **easy** (longer, ease +0.15). Intervals are capped at a year; ease is kept between 1.3 and 3.0. The queue prioritises overdue days, then difficult status, lapses and low ease. Learners can postpone or pick a date manually. It's a simple, transparent study aid, not a retention guarantee.

### Daily plan

`generateDailyPlan` fits the learner's daily minutes: due reviews first, then resuming an in-progress passage (or the next uncovered ayahs of the focus surah, sized by level), vocabulary due, understanding, and a short reflection — each with a plain-language "why". It halves new material after a run of difficult reviews. Items can be skipped for the day; minutes and goals are editable.

---

## Community features (future)

Study circles, teacher-guided groups, shared plans and family spaces are **not implemented**. The data layer is per-learner by design; group features should use separate top-level collections (`circles/{id}`, `circles/{id}/members/{uid}`) with explicit membership rules, never by loosening `users/{uid}` access.

---

## Known limitations

* Translations were written by AI and should be reviewed by native speakers. Data that only exists in English stays English: surah-name meanings (e.g. "The Cave"), English word-by-word glosses for languages the source doesn't cover, and raw network/server error details. Signed-in pages render in English for a moment before switching languages (they are prerendered). Text styles other than Friendly are fully written for English and Indonesian; other languages use their Friendly wording.
* Reminders depend on the browser: no push server, so notifications need an open tab/installed app (calendar export works regardless).
* The service worker was verified with a Node harness against the production server; registration could not be exercised in the development browser pane used for testing.
* Guest data lives in one browser; clearing site data removes it. Export from Settings.
* Word-by-word, tafsir and audio need network access to their providers.
* The tutor's rate limit is per server instance.
* Recitation recordings live in one browser on one device and are never synced or backed up.
* Not implemented: community features, roots/morphology, occasions of revelation, cross-references, automated recitation assessment (intentionally).
