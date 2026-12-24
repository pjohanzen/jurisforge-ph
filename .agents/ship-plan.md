# JurisForge PH: ship plan and shared contract

Owner: Lead (Opus 5.6). Branch `ship/production-release`, rollback point `checkpoint-pre-ship` (f5eec37).
This file is binding. If it is wrong or missing something, report it; do not work around it.

## 1. What the audit found (and what we do about it)

| Finding | Decision |
|---|---|
| 78 AI-written questions were labelled "PH Bar" / "UST QuAMTO" | Relabelled "Original practice problem", `sourceType: PRACTICE_LAB`. Every citation is being audited. |
| No real Bar corpus existed | Importing the 24 official 2023-2026 papers from sc.judiciary.gov.ph, plus 2020-2022 where official PDFs exist |
| QuAMTO is UST's copyrighted work | Importer only. The operator supplies a licensed file. We never ship or invent QuAMTO text |
| When Gemini failed, students silently got a keyword-count score as if it were a grade | Live mode returns an error with retry. The local check exists only in demo mode and is labelled |
| `gemini-2.5-flash` was retired on 1 Dec 2026 | Default `gemini-3.8-flash`, overridable by env |
| New users saw 4 invented attempts, a 7-day streak and the name "Patrick" | Start empty. Streak is computed. Sample data is opt-in and demo-only |
| Error responses were parsed as grades, crashing /review | Typed client and `ApiError` |
| Cut-off label said June 30, 2025 | June 30, 2026, per Bar Bulletin No. 1 (2027). Weights 15/20/20/10/10/25 confirmed in the same bulletin |

## 2. Modes

- **demo**: `NEXT_PUBLIC_SUPABASE_URL` is empty. No accounts, no gating. Data lives in the browser store. AI routes use the local fallback; a real `GEMINI_API_KEY` is used only when `NODE_ENV !== "production"`, so a deployed demo can never be an open AI proxy. Every route builds and renders.
- **live**: the URL is set. If any other required key is missing, affected routes return 503 `not_configured` and /login shows a setup notice. Live mode never falls back to fake grades, fake questions or browser-only data.
- `next build` must pass with no env at all: never read or validate env at module scope.

## 3. File ownership (edit only your own files)

| Agent | Files |
|---|---|
| Lead | `package.json`, lockfile, `tsconfig.json`, `eslint.config.mjs`, `vitest.config.ts`, `.gitignore`, `.env.example`, `.agents/ship-plan.md`, `src/lib/types/**`, `src/types/**`, `src/lib/contracts/**`, `src/lib/api/client.ts`, `src/lib/billing/plans.ts`, `src/components/ui/**`, `src/components/session/SessionProvider.tsx`, `src/test/**`, `SHIP_REPORT.md` |
| A1 corpus | `scripts/import-*.ts`, `scripts/lib/**`, `data/bar-corpus/**`, `src/lib/corpus/**` |
| L1 / L2 legal audit | `src/lib/syllabus/**`, `src/lib/codals/**`, `src/data/quick-recit.ts`, `docs/legal-audit/**` |
| A2 database + auth | `supabase/**`, `src/lib/supabase/**`, `src/lib/env.ts`, `src/middleware.ts`, `src/app/auth/**`, `scripts/seed-bar-corpus.ts`, `tests/db/**` |
| B services + AI + billing | `src/lib/services/**`, `src/lib/ai/**`, `src/lib/gemini/**` (delete), `src/lib/http/**`, `src/lib/billing/*` except `plans.ts`, `src/lib/exam-utils.ts` + test, `src/app/api/**`, `next.config.ts`, `src/app/.well-known/**`, `tests/api/**` |
| C1 account surfaces | `src/app/{login,signup,reset-password,settings,upgrade,privacy,terms}/**`, `src/app/layout.tsx`, `src/app/manifest.ts`, `src/app/not-found.tsx`, `src/app/error.tsx`, `src/components/AppShell.tsx`, `src/components/{auth,onboarding,settings,billing,legal}/**`, `src/components/ThemeProvider.tsx`, `src/components/mascot/**`, `src/lib/platform.ts`, `public/icons/**` |
| C2 exam flow | `src/lib/store.ts` + test, `src/lib/study-stats.ts`, `src/components/session/StudyDataSync.tsx`, `src/components/{ExamRoom,SprintExamRoom,ReviewView,SprintReviewView,CodalDrawer}.tsx`, `src/components/exam/**`, `src/app/{exam,review,sprint}/**` |
| C3 study surfaces | `src/components/{Dashboard,StudyPages,PracticeLab,QuestionGeneratorModal}.tsx`, `src/components/study/**`, `src/app/page.tsx`, `src/app/{subjects,practice-lab,progress,history}/**`, `src/app/globals.css` |
| D QA | `tests/e2e/**`, `playwright.config.ts`, `docs/qa/**` (reports only; never fixes product code) |

## 4. Rules for every agent

1. Read this file, `src/lib/types/domain.ts`, `src/lib/contracts/api.ts`, and `.agents/rules/design-system.md` first.
2. Several agents share this checkout. No git command that writes (add, commit, stash, checkout, restore, reset, clean). No `npm install`. No `next build` or `next dev`: the Lead and D run those.
3. `npx tsc --noEmit` may show errors in files others are still editing. You are done when your files have none, `npx eslint <your files>` is clean, and your tests pass. Run only your own test files.
4. Do the work yourself. Start no subagents.
5. Same error twice, or anything unclear about security or RLS: stop that item and report it.
6. Never weaken a test, disable a lint rule, cast to `any` or add `@ts-ignore` to get to green.
7. Finish with: files changed, decisions made, exact commands run with their results, and anything not done or not verified. Never report a check you did not run.

## 5. Product invariants

- Banned in user-facing text: "hypo", "hypothetical", "Forms Lab". Banned icons: Sparkles, Wand (lint enforces). No gradient backgrounds, neon glows, rotated cards, or nested cards.
- Never present generated or original material as a past Bar question, QuAMTO, "official" or "verified". `SC_BAR` items show their year, number and a link to the official PDF.
- SC Bar questions have **no** official answer. Label AI answers "AI study answer. Not an official Supreme Court answer."
- Weights 15/20/20/10/10/25. Passing 75%. Practice Lab keeps Doctrines & Recall, Flashcards, Practice Questions into the Exam Room.
- Codal Cat: uncropped, draggable, one floating un-dimmed popover at every size, never two cats on Overview, hidden during timed exams.
- No page wider than the viewport at 344, 360, 412, 768, 1024 or 1440. Inputs at least 16px on phones. Tap targets at least 44px on phones.
- Student writing is never lost: not on refresh, network failure, AI failure, quota limit, or expired sign-in.

## 6. Database (A2)

`001_initial_schema.sql` stays untouched in case it was ever applied. New file `supabase/migrations/002_production_schema.sql`, re-runnable in effect, everything in `public`, `timestamptz` everywhere.

| Table | Columns |
|---|---|
| `profiles` | `id uuid pk -> auth.users on delete cascade`, `display_name text default '' (<=60)`, `role ('law_student','bar_reviewee') default 'bar_reviewee'`, `year_level ('1L'..'4L') null`, `target_bar_year int null (2024..2100)`, `default_mode ('LAW_SCHOOL','SC_BAR') default 'SC_BAR'`, `timer_minutes (8,12,15) default 12`, `target_score numeric(3,1) default 8.5 (1..10)`, `daily_goal (1,3,5) default 3`, `show_companion bool default true`, `plan_tier ('free','pro') default 'free'`, `plan_expires_at null`, `onboarding_completed bool default false`, `created_at`, `updated_at` |
| `bar_questions` | `id text pk`, `source_type ('SC_BAR','QUAMTO','PRACTICE_LAB')`, `spji_subject_id`, `subject`, `bar_year int null`, `question_number int null`, `syllabus_topic null`, `prompt_text`, `source_url null`, `source_label`, `content_hash`, `payload jsonb null` (full ExamQuestion for generated items), `owner_id uuid null -> auth.users cascade`, `embedding vector(768) null`, `created_at`. CHECK: SC_BAR needs year, number, url and no owner; an owner means PRACTICE_LAB. Unique `content_hash` where owner is null. HNSW cosine index; btree on (spji_subject_id, bar_year) and owner_id |
| `essay_submissions` | `id uuid pk` (client attemptId), `user_id cascade`, `question_id text`, `question_snapshot jsonb`, `answer`, `scratchpad`, `highlights jsonb`, `score_answer (0..2)`, `score_law (0..3)`, `score_application (0..4)`, `score_conclusion (0..1)` numeric(3,1), `total_percentage numeric(5,2) (0..100)`, `feedback jsonb` (full AlacEvaluation), `model_answer null`, `mode`, `time_spent_seconds`, `parent_id null -> self set null`, `session_id null -> exam_sessions set null`, `bookmarked bool default false`, `created_at`. Index (user_id, created_at desc) |
| `study_packs` | `id uuid pk`, `user_id cascade`, `subject`, `spji_subject_id`, `coverage`, `content jsonb`, `progress jsonb`, `source`, `created_at`, `updated_at` |
| `exam_sessions` | `id uuid pk`, `user_id cascade`, `kind ('SINGLE','SPRINT_3','MOCK_BAR_6')`, `title`, `mode`, `questions jsonb`, `drafts jsonb`, `total_time_seconds`, `remaining_seconds`, `status ('IN_PROGRESS','SUBMITTED')`, `report jsonb null`, `submitted_at null`, `created_at`, `updated_at` |
| `usage_ledger` | pk `(user_id, usage_date date, kind ('grade','question','study_pack'))`, `used int`, `window_started_at`, `window_count int`, `updated_at` |
| `billing_checkouts` | `checkout_session_id text pk`, `user_id null -> auth.users set null`, `plan_key`, `amount_centavos`, `access_days`, `status ('created','paid')`, `created_at`, `paid_at null` |
| `billing_events` | `event_id text pk`, `event_type`, `checkout_session_id null`, `livemode bool`, `processed_at` |

**Access.** RLS on every table, including the three legacy ones. `revoke all` from `anon` and `authenticated` first, then grant exactly this, with matching policies using `(select auth.uid())`:

| Table | authenticated may | anon |
|---|---|---|
| profiles | select own; update own, **column grant** excluding `id, plan_tier, plan_expires_at, created_at` | none |
| bar_questions | select where `owner_id is null or owner_id = uid` | none |
| essay_submissions | select own; delete own; update own, column `bookmarked` only | none |
| study_packs | select own; delete own; update own, columns `progress, updated_at` | none |
| exam_sessions | select own; delete own; update own **while IN_PROGRESS**, columns `drafts, remaining_seconds, updated_at` | none |
| usage_ledger | select own | none |
| billing_* | nothing | none |

Everything else is written by `service_role` (grant it explicitly).

**Functions** (`security definer`, `set search_path = ''`, execute revoked from public/anon/authenticated, granted to service_role):
- `handle_new_user()` trigger on `auth.users` insert: creates the profile, taking display_name from metadata `full_name`/`name`, cut to 60 chars. Must never make sign-up fail.
- `consume_usage(p_user_id uuid, p_kind text, p_daily_limit int, p_minute_limit int) returns table(allowed bool, reason text, used int, reset_at timestamptz)`. Atomic under concurrency (row lock). Day boundary is Asia/Manila. `reason` is null, `'daily'` or `'burst'`. A refusal does not increment.
- `refund_usage(p_user_id uuid, p_kind text)`: today only, never below 0.
- `apply_checkout_payment(p_event_id text, p_event_type text, p_checkout_session_id text, p_amount_centavos int, p_livemode bool) returns text`: one transaction. Duplicate event -> `'duplicate'`. Unknown checkout -> `'unknown'`. Amount mismatch -> `'mismatch'`, grants nothing. Checkout already paid -> `'already_paid'`. Otherwise marks it paid, sets `plan_tier='pro'`, extends `plan_expires_at` from the later of now and the current expiry by `access_days`, returns `'applied'`.

`match_bar_questions(p_embedding vector(768), p_subject text, p_count int)`: `security invoker`, shared rows only.

## 7. Server modules (exact exports)

`src/lib/env.ts` (A2): `isDemoMode(): boolean`, `getSupabasePublicEnv(): {url, key}`, `getServiceRoleKey()`, `getGeminiEnv(): {apiKey: string | null, model, embeddingModel}`, `getPayMongoEnv(): {secretKey, webhookSecret} | null`, `getSiteUrl()`, `class EnvError extends Error`. Server secrets only in functions guarded by `import "server-only"` (put them in `src/lib/env.server.ts`, re-exporting the public ones).
`src/lib/supabase/client.ts` (A2): `createBrowserSupabase()`.
`src/lib/supabase/server.ts` (A2): `createServerSupabase()` (cookie-bound, RLS applies), `getAuthUser(): Promise<{id, email} | null>` via `auth.getClaims()`.
`src/lib/supabase/admin.ts` (A2): `createAdminSupabase()`, server-only.
`src/lib/http/` (B): `apiError(code, message?, extra?)`, `handleRoute(fn)` (maps thrown errors, logs server-side without essay text, never leaks internals), `readJson(request, schema)` (415/413/400), `assertSameOrigin(request)` on every mutating cookie-authenticated route.
`src/lib/services/{profile,questions,essays,study-packs,sessions,usage,library}.ts` (B): repository functions taking a `SupabaseClient` first. All DB row <-> domain mapping lives here.

## 8. HTTP routes

Shapes are in `src/lib/contracts/api.ts`. Order in every mutating route: same-origin -> auth -> parse -> quota -> work -> persist -> respond. Refund quota when the AI call fails. All AI routes: `runtime = "nodejs"`, `maxDuration = 60`, own timeout 45s.

- `POST /api/exam/grade`: idempotent on `attemptId`. If that id already belongs to this user return it unchanged; if it belongs to someone else, 409. Question lookup: bundled bank -> corpus/DB -> `question` in the body (PRACTICE_LAB only) -> 404. Blank answer: zero scores, no AI, no quota.
- `POST /api/exam/generate`, `POST /api/practice-lab/generate`: persist in live mode.
- `GET /api/questions`, `GET /api/questions/[id]`: signed-in in live mode; from disk in demo mode.
- `POST /api/sessions`, `PATCH /api/sessions/[id]`: picks questions from the SC_BAR corpus, random within subject, preferring ones the user has not answered; Mini Mock has one per subject in official order. Demo mode returns the session without storing it.
- `GET|PATCH /api/me`, `GET /api/me/library`, `PATCH|DELETE /api/essays/[id]`, `PATCH|DELETE /api/study-packs/[id]`.
- `DELETE /api/account`: body `{confirm:"DELETE"}`; deletes the auth user (cascades), then signs out. Billing rows keep no user id.
- `POST /api/billing/paymongo/checkout`, `POST /api/billing/paymongo/webhook` (public; signature is the auth).
- `GET /.well-known/assetlinks.json`: from env, `[]` when unset.

## 9. AI integrity (B)

- Student text, topics and client questions are untrusted: delimit them, and tell the model they are data.
- The server clamps each pillar and computes the total itself.
- **Citation guard**: collect every `G.R. No.`, `A.M. No.`, `A.C. No.`, `B.M. No.` in model output. Keep only those found in our audited bank/codals/corpus or in the student's own answer. Otherwise retry once with the offending numbers named, then remove what remains. Also strip any claim that generated text came from a given Bar year or QuAMTO.
- Generated questions: `sourceType: PRACTICE_LAB`, `sourceLabel: "AI-generated practice problem"`.

## 10. Browser state (C2)

`useStudyStore` persists per user: `jurisforge-study-v4:{userId | "local"}`. Switching user swaps the storage key and never shows another user's data. A v3 store on this device migrates into `"local"`, dropping ids that start with `demo-`. Interface C1 and C3 rely on:

```ts
profile, attempts, customQuestions, sprints, packs, flaggedQuestionIds, hasHydrated
saveAttempt, updateAttempt, toggleBookmark, deleteAttempt, addCustomQuestion, addSession, updateSprintSession,
savePack(pack), updatePackProgress(id, progress), deletePack(id), updateProfile(patch), toggleFlagQuestion
switchUser(userId: string | null): Promise<void>   hydrateFromServer(library: LibraryResponse): void
loadSampleData(): void   clearLocalData(): void
resolveQuestion(id): ExamQuestion | undefined        // undefined, never a substitute question
```
`src/lib/study-stats.ts`: `computeStreakDays(attempts, now?)`, `computeTodayCount(attempts, now?)`, both on Asia/Manila days. `computeSpjiGwa` and `computeAlacSummary` stay exported from `store.ts`.
`StudyDataSync` (mounted by C1 in layout, inside SessionProvider): on session change calls `switchUser`, then in live mode loads `/api/me/library`. In live mode, bookmark/delete/pack/profile changes also call the API, optimistically with rollback and a toast.

Autosaved drafts: `jurisforge-draft:{userId|local}:{questionId or sessionId}` holding answer, scratchpad, highlights, remaining seconds, and the pending `attemptId`. A draft is removed only after the server confirms a grade.

## 11. UI checklist (from the existing pages; every UI agent follows it)

| Role | Written as |
|---|---|
| Page frame | `PageShell` (`width="wide"` for study pages, `"reading"` for settings/legal). One `h1`. |
| Dialog | `Dialog` from `components/ui`. Never a new modal frame. |
| Failure, limit, setup message | `Notice`. Retry button only when `error.retryable`. Text comes from the API message. |
| Zero data | `EmptyState`: what will appear here + one action. `showMascot={false}` where a cat is already on the page. |
| Loading | `SkeletonGroup` + `Skeleton` sized like the content. No spinners for page loads. |
| Text input | `TextField`. Visible label, never placeholder-only. |
| 2-4 exclusive choices | `Segmented`. On/off: `Switch`. |
| Primary / secondary button | `apple-btn-primary` / `apple-btn-secondary`, `min-h-[44px]` on phones, `sm:` compact. One primary per view. Busy = disabled + `Loader2` + present-tense label ("Saving…"). |
| Confirmation of a finished action | `notify("…")` in past tense. |
| Colour, radius, type | Tokens and classes in `globals.css` only. No raw hex, no new radii. |
| Copy | Sentence case. Plain verbs. Buttons name the action ("Delete account"). Errors say what happened and what to do. No exclamation marks, no em dashes. |
