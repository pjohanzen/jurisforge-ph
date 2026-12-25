# JurisForge PH: ship progress

## Cycle 0 — Audit and baseline

Completed before Cycle 1. Independent reviews and legal audits are in `docs/qa/` and `docs/legal-audit/`.

### Already fixed (verified in the working tree before Cycle 1)

- D1-01 open redirect through dot segments in `next` (`sanitizeNextPath` rejects paths whose parsed pathname starts with `//`).
- D1-02 NUL/lone-surrogate sanitization in `readJson`, FK 23503 retry in `insertEssay`, refund cap and burst-window preservation in `refund_usage`.
- D1-04 test-mode PayMongo payment granting Pro (webhook ignores events whose `livemode` does not match the configured key).
- D1-05 unmatched/mismatched payment burned (SQL records events only for `applied` / `already_paid`; route returns 500 for `unknown`).
- D1-07 write limits for non-AI writes (`blank_essay`, `session` burst/daily limits) and database size/clock constraints in `002_production_schema.sql`.
- D1-09 essays older than 500 silently dropped (paged essay/session loading with cursors).
- D2-01 two-tab exam draft overwrite.
- D2-03 sprint and mock essays missing from the weighted average.
- D2-04 two-tab / two-device booklet overwrite.
- D2-05 expired sign-in handing an essay to the next account.
- D2-09 one oversized answer stopping the whole booklet saving.
- D2-10 "Examplify mode" visible to students.
- D2-13 open tab keeping the old account after an account switch.

### Legal audits

- L1 legal citation audit complete: `docs/legal-audit/L1.md`.
- L2 legal citation audit complete: `docs/legal-audit/L2.md`, `docs/legal-audit/L2-remedial-ethics.md`, `docs/legal-audit/L2-subjects-recit.md`.

## Cycle 1 — P0 fixes (complete; fully verified in Cycle 2)

### Worker A (Backend, AI & Docs) — complete

- [x] `.agents/roadmap.md` and `.agents/progress.md` created.
- [x] D1-03 / D2-02 server half: AI practice questions use `plq-${packId}-${i + 1}`; `getUserLibrary` disambiguates legacy `plq-N` essay snapshots per attempt with `${questionId}--${attemptId}` and updates returned attempt ids.
- [x] D1-06 citation guard hardening: accepts `:`, `#`, `Number`, uppercase `V.`/`VS.`, `In re` / `Matter of`, and catches `UDK-`, `OCA IPI`, `N SCRA N`, `N Phil. N`; verified allowlist still passes (`15 Phil. 488`). Bare doctrine nicknames remain a documented pattern limitation.
- [x] D1 Low #1: grading `verified` allowlist excludes client `suggestedAnswer` and `factPattern`; unverified cited items are dropped before sanitization can mask them.
- [x] D1 Low #3: `stripProvenanceClaims` applied across AI grading output fields.
- [x] D2-07 `inferSpjiSubjectId`: `crim.*proc` -> `remedial-ethics` before criminal; `ip`, `pil`, `sec` matched on word boundaries.
- [x] D1-08 `deleteEssay` blanks matching `answer`, `scratchpad`, `highlights` and drops dangling `attemptId` in linked `exam_sessions.drafts` via admin client, best-effort; SQL trigger also enforces this.
- [x] Proof tests flipped/updated: `tests/review/d1-grading.test.ts`, `tests/review/d1-redirect-and-billing.test.ts`, `tests/review/d-findings.test.ts` (D1-01, D1-02, D1-03, D1-04 via webhook test, D1-05, D1-06, D1-07, D1-08 SQL trigger, D2-02 browser helper).

### Worker B (Frontend & Store) — complete

- [x] D2-02 browser half (landed in `study-helpers.ts`; review tests flipped)
- [x] D2-06 AI study answer labeling
- [x] D2-11 Demo sprint PASSED badge fix
- [x] D2-08 sign-out cache cleanup
- [x] D2-12 store hydration merge

### Worker A verification run (all through `.agents/check.sh`)

- `npx vitest run tests/review/d1-grading.test.ts tests/review/d1-redirect-and-billing.test.ts src/lib/ai` — 4 files, 58 tests passed.
- `npx vitest run tests/review/d-findings.test.ts` — 1 file, 2 tests passed.
- `npx eslint` on the nine owned TS/test files — clean.
- `npx tsc --noEmit` — no errors in Worker A files; only remaining errors are in Worker B files `src/components/SprintExamRoom.test.tsx` and `src/components/SprintReviewView.test.tsx` (missing `nextCursor` in `LibraryResponse` fixtures).

### Open items handed to Cycle 2

- D1 Low #2, #6, #8 and D2 Low #3, #7, #11, #12, #13, #14 remain as listed in `.agents/roadmap.md`.

## Cycle 2 — Lead review fixes

### Worker A (Backend, AI & Test Fixtures) — complete

- [x] Lead finding #1 (`src/lib/services/library.ts`): `getUserLibrary` now disambiguates every legacy `plq-N` attempt as `${questionId}--${attemptId}` (even across cursor pages) and includes non-legacy attempt snapshots (official SC Bar corpus and new `plq-${packId}-N` Practice Lab questions) in `LibraryResponse.questions` when not already bundled or present.
- [x] Lead finding #2 (`src/lib/ai/grade.ts`): client-provided questions no longer contribute `questionPrompt` or `controllingDoctrines` to the `verified` citation allowlist (in addition to `factPattern` and `suggestedAnswer`).
- [x] D2-07 client duplicate (`src/components/study/practice-lab-data.ts`): `inferSubjectBucket` matches `LAW_SUBJECT_GROUPS` entries first (case-insensitive trimmed exact match), checks `crim.*proc` before criminal, and uses word boundaries for `ip`, `pil`, and `sec`.
- [x] Test fixtures/mocks: added `nextCursor: null` to library fixtures in `SprintExamRoom.test.tsx` and `SprintReviewView.test.tsx`; added `ThemeCycleButton` to ThemeProvider mocks in `ReviewView.test.tsx`, `SprintExamRoom.test.tsx`, and `SprintReviewView.test.tsx`; mocked `api.me` for account-check tests; aligned two stale SprintExamRoom assertions with clock-key persistence and incremental draft sync.
- [x] Verification (all through `.agents/check.sh`):
  - `npx tsc --noEmit` — exit 0.
  - `npx vitest run tests/review/d1-grading.test.ts tests/review/d2-review-and-store.test.tsx src/components/ReviewView.test.tsx src/components/SprintExamRoom.test.tsx src/components/SprintReviewView.test.tsx` — 5 files, 65 tests passed.
  - `npx eslint src/lib/services/library.ts src/lib/ai/grade.ts src/components/study/practice-lab-data.ts src/components/ReviewView.test.tsx src/components/SprintExamRoom.test.tsx src/components/SprintReviewView.test.tsx` — clean (exit 0).

## Cycle 3 — Full QA & ship readiness

- Playwright passed **270/270** across all 6 viewports (344, 360, 412, 768, 1024, 1440) × Light/Dark plus 3 journey projects.
- Security, copy, and asset audits passed; `tsc` passed; `npm run build` passed.
- Three non-runtime blockers were found and fixed by Worker A in Cycle 3b without touching runtime app code:
  - QA-1: `postcss.config.mjs` lint warning.
  - QA-2: `ExamRoom.test.tsx` ThemeCycleButton mock.
  - QA-3: `tests/api/grade.test.ts` enforceWriteLimit mock.

## Cycle 3c — Final QA re-check (Worker C) — COMPLETE

All commands run through `.agents/check.sh`:

- `npx tsc --noEmit` — exit 0.
- `npm run lint` (`eslint . --max-warnings=0`) — exit 0, 0 warnings.
- `npx vitest run` — exit 0, **39 test files passed, 349 tests passed**.
- `npm run build` — exit 0, Next.js 15.5.31, **37 route entries** (16 static, 21 dynamic), 28 static pages generated.
- `.env.example` + secret scan — every required variable documented; zero real secrets in tracked/untracked client code; `.env*` ignored except `.env.example`.
- `SHIP_REPORT.md` written at project root.

**Cycles 1, 2, 3, 3b, and 3c are COMPLETE.** Rollback point: `f5eec37` (`tag: checkpoint-pre-ship`), branch `ship/production-release`. Owner must confirm Season Pass duration (270 days) and pricing (PHP 449 / PHP 2,499) before live billing.

## Launch & Google Play TWA Hardening Pass — Final QA (Worker C) — COMPLETE

Verified pre-hardening checkpoint: commit `114d43a` (`chore(release): verified production release checkpoint before TWA hardening`) on `ship/production-release`. Hardening changes sit on top of `114d43a` in the working tree. All gates run sequentially through `.agents/check.sh`:

- [x] `npm run preflight` — exit 0. No env vars: reported `MISSING` for all required vars, `WARN` for defaulted AI model vars, `SKIPPED` for live DB probe, `GO-LIVE READY: NO (10 missing items)`; zero crashes, zero secrets printed.
- [x] `npx tsc --noEmit` — exit 0.
- [x] `npm run lint` — exit 0, 0 warnings (`eslint . --max-warnings=0`).
- [x] `npx vitest run` — exit 0, **42 test files passed, 371 tests passed**, including `src/lib/platform/runtime.test.ts` (14 tests), `src/components/billing/PlanPanel.test.tsx` (2 tests), and `tests/api/health-and-assetlinks.test.ts` (6 tests).
- [x] `npm run build` — exit 0, **40 route entries** (18 static, 22 dynamic), 30 static pages generated; `/api/health`, `/.well-known/assetlinks.json`, `/robots.txt`, `/sitemap.xml`, and `/manifest.webmanifest` all present in the built route manifest.
- [x] `npx playwright test --workers=1` — exit 0, **270/270 passed** across all 6 viewports × Light/Dark and the 3 journey projects.
- [x] Manifest & Play Console audit — `src/app/manifest.ts` has `id`, `start_url`, `scope`, `display: "standalone"`, `orientation`, and all 4 icon files exist under `public/icons/`; `/privacy`, `/terms`, and `/settings` (Delete account) exist and build cleanly.

Hardening pass added: `scripts/preflight-go-live.ts` + `npm run preflight`, `GET /api/health`, `/robots.txt`, `/sitemap.xml`, `X-Frame-Options: SAMEORIGIN`, `/.well-known/assetlinks.json` dual env aliases, and `src/lib/platform/runtime.ts` TWA detection + Play Store PayMongo suppression + Digital Goods API seam. `SHIP_REPORT.md` updated with updated gate numbers and the Launch & Google Play TWA Hardening Pass runbook. Worker C edited only `SHIP_REPORT.md` and `.agents/progress.md` after all gates passed.

## Cycle 4 — Live verification, layout and adversarial client-data review

### 4A — Live-mode signed-out verification
- Added the live-mode Playwright check (`tests/e2e/live-signed-out.spec.ts`, `E2E_MODE=live`) against a build configured with placeholder Supabase settings: private pages redirect to sign-in and keep the return path, public pages stay public, public metadata/manifest/icons and `/api/health` respond 200, health reports live mode without exposing secret values, private and mutating APIs answer 401 without a session, cross-origin mutating API calls answer 403, the PayMongo webhook refuses unsigned calls, and login/signup render without CSP violations, console errors or the demo banner.
- Made `/api/health`, `/robots.txt` and `/sitemap.xml` public in the auth middleware; one shared same-origin check (`src/lib/http/same-origin.ts`) is used by both middleware and API routes.
- Changed `X-Frame-Options` from `SAMEORIGIN` to `DENY` in `next.config.ts`.

### 4B — Layout fixes
- Tablet touch-nav labels are centered in their tap targets (`src/components/AppShell.tsx`: `inline-flex items-center justify-center` on the nav links).
- `Notice` gained `layout="stacked"` so the auth-page demo notice keeps its action below the text at every width (`src/components/auth/AuthShell.tsx`, `src/components/ui/Notice.tsx`), covered by `src/components/ui/Notice.test.tsx` (2 tests) and `src/components/auth/AuthShell.test.tsx` (1 test).

### 4C — Adversarial review of the client data-loss fixes
- Independent review report: `docs/qa/C4-client-data-review.md`. Original red run: 4 failed | 7 passed test files (11 total); 10 failed | 69 passed tests (79 total). All 10 failures were the red tests for tickets C4-01..C4-10.
- Tickets filed: **C4-01 High** legacy `plq-N` Practice Lab drafts orphaned by the pack-qualified id; **C4-02 High** booklet record without `unsynced` erased when opened; **C4-03 High** local/signed-out tab skips the `/api/me` check before grading; **C4-04 High** server-deleted essay returns after reload from the local cache; **C4-05 Medium** deleted essay kept as an `OtherVersion` in an open booklet; **C4-06 Medium** failed save in a closed tab never retried by another open tab that says Saved; **C4-07 Medium** finishing a booklet deletes a newer scratchpad from another tab; **C4-08 Low** stale `/api/me` reply applied after the account marker changed again; **C4-09 Medium** old demo booklet essays missing from the weighted average; **C4-10 Low** legacy `jurisforge:{id}` draft ignored for a signed-in student.

## Cycle 5 — C4 fixes, lead review and full gate

### 5A — C4-01..C4-10 fixes
- Fixed all ten C4 tickets across the exam rooms/exam components (`draft-storage.ts`, `SprintDraftStorage.ts`, `SprintExamRoom.tsx`, `account-check.ts`) and store/session (`store.ts`, `SessionProvider.tsx`, `Dashboard.tsx`, `ProgressView.tsx`, `CodalCatCompanion.tsx`).
- Review tests in `tests/review/c4-exam.test.tsx` (12), `c4-sprint.test.tsx` (9), `c4-store-session.test.tsx` (9) and `c4-average.test.tsx` (2) now pass; `src/components/ExamRoom.test.tsx` and `tests/review/d2-exam-room.test.tsx` were updated for the always-check-account behavior.

### 5B — Lead-review follow-ups
- Consolidated the same-origin guard into `src/lib/http/same-origin.ts`, used by `src/middleware.ts` (cross-site API mutations get 403 JSON before auth can answer 401) and `src/lib/http/request.ts`; `/api/health`, `/robots.txt` and `/sitemap.xml` are public in `src/lib/supabase/middleware.ts`; `X-Frame-Options: DENY` in `next.config.ts`.

### 5B-fix — Session probe once per load
- Lead review caught the foreground `/api/me` probe running again on every navigation. `src/components/session/SessionProvider.tsx` now probes once per page load and skips `/login`, `/signup` and `/reset-password`; covered by `src/components/session/SessionProvider.test.tsx` (4 tests).

### Gate results (Worker 5C, 25 Dec 2026 — all green, all through `.agents/check.sh`)

| # | Check | Exit | Result |
|---|---|---|---|
| 1 | `npx tsc --noEmit` | 0 | Zero TypeScript errors |
| 2 | `npm run lint` | 0 | `eslint . --max-warnings=0`: 0 errors, 0 warnings |
| 3 | `npx vitest run` | 0 | **49 test files passed, 410 tests passed** (0 failed, 0 skipped) |
| 4 | `rm -rf .next && npm run build` (demo, no env) | 0 | Next.js 15.5.31; 40 route entries (18 static, 22 dynamic); 30 static pages generated |
| 5 | `npx playwright test --workers=1` | 0 | **270/270 passed** across 12 layout projects (6 viewports × light/dark) and 3 journey projects; reuses the step 4 build (`next start`, no rebuild) |
| 6 | Live build + `npm run test:e2e:live` (`E2E_WORKERS=1`, placeholder Supabase env) | 0 | Build passed (30 static pages); **9/9 live signed-out tests passed** |
| 7 | `rm -rf .next && npm run build` (restore demo, no env) | 0 | Demo build restored, 30 static pages generated |
| 8 | Secret scan of demo `.next/static` | 0 | 0 hits for `SUPABASE_SERVICE_ROLE`, `PAYMONGO_SECRET`, `PAYMONGO_WEBHOOK`, `GEMINI_API_KEY`, `sk_live_`/`sk_test_` values; names appear only in `.next/server/**`; no `"use client"` file imports `env.server` or reads those variables |
| 9 | Copy grep in `src` | 0 | No user-facing "Hypo", "Hypothetical", "Forms Lab", "Examplify" or "unlimited"; only `Math.hypot`, test assertions, and code comments matched |
| 10 | Scope check (`git status --short`, `git diff --stat`) | 0 | 29 files changed (20 modified, 9 new), all within the Cycle 4/5 expected set; `universal_multi_agent_orchestration_prompt.md` left untracked (owner's file) |

Committed as `6cfa8ae` (`fix: Cycle 4/5 live-mode, layout and student data-loss fixes`).

## Cycle 6 — Atomic booklet draft saves with per-question revisions

### 6A — Server
- Added `public.save_session_drafts` in `supabase/migrations/002_production_schema.sql`: row lock on the session, a `rev` save count per question, `baseRev` conflict detection, identical-content no-op, size check, and `SUBMITTED` guard unless `p_submit` is true.
- Updated `src/lib/services/sessions.ts`, `src/lib/contracts/api.ts`, `src/lib/types/domain.ts` and `src/app/api/sessions/[id]/route.ts` to use the function and return conflicts.
- Tests: `tests/db/save-session-drafts.test.ts` (8), `tests/api/sessions-route.test.ts` (7), `tests/api/sessions.test.ts` (2).

### 6B — Client
- Updated `src/components/SprintExamRoom.tsx` and `src/components/exam/SprintDraftStorage.ts` to send per-question `baseRev`, keep the other version on conflict, and resend the student's text.
- Tests: `tests/review/c6-booklet-revisions.test.tsx` (7).

### 6B-fix — Always send baseRev
- Lead review caught that a save could omit `baseRev`; the client now always sends `baseRev` on booklet draft saves.

### Gate results (Worker 6C, 25 Dec 2026 — all green, all through `.agents/check.sh`)

| # | Check | Exit | Result |
|---|---|---|---|
| 1 | `npx tsc --noEmit` | 0 | Zero TypeScript errors |
| 2 | `npm run lint` | 0 | `eslint . --max-warnings=0`: 0 errors, 0 warnings |
| 3 | `npx vitest run` | 0 | **52 test files passed, 432 tests passed** (0 failed, 0 skipped) |
| 4 | `rm -rf .next && npm run build` (demo, no env) | 0 | Next.js 15.5.31; 40 route entries (18 static, 22 dynamic); 30 static pages generated |
| 5 | `npx playwright test --workers=1` | 0 | **270/270 passed** across 12 layout projects (6 viewports × light/dark) and 3 journey projects; reuses the step 4 build |
| 6 | Live build + `npm run test:e2e:live` (`E2E_WORKERS=1`, placeholder Supabase env) | 0 | Build passed (30 static pages); **9/9 live signed-out tests passed** |
| 7 | `rm -rf .next && npm run build` (restore demo, no env) | 0 | Demo build restored, 30 static pages generated |
| 8 | Secret scan of demo `.next/static` | 0 | 0 hits for `SUPABASE_SERVICE_ROLE`, `PAYMONGO_SECRET`, `PAYMONGO_WEBHOOK`, `GEMINI_API_KEY` and `sk_live_`/`sk_test_` values |
| 9 | Migration re-apply | 0 | Covered by `tests/db/rls-and-schema.test.ts:137` (re-runs `002_production_schema.sql` after bootstrap); passed |
| 10 | Scope check (`git status --short`, `git diff --stat`) | 0 | 11 files changed (8 modified, 3 new), all within the Cycle 6 expected set; `universal_multi_agent_orchestration_prompt.md` left untracked (owner's file) |

## Cycle 7 — Pre-go-live owner prep (support email, counsel review, QuAMTO licence, sensitive content)

### 7A1 — Repository moved out of iCloud (verified)
- Project moved from `/Users/pjohanzen/Documents/stuff/Law App` to `/Users/pjohanzen/Dev/jurisforge-ph` on 25 Dec 2026 19:18 PST, branch `ship/production-release`, HEAD `240bb59`; stash none; `.env.local` did not exist in source and was not copied.
- Copy verified: 380 tracked files in source and target; rsync copy exit 0 (after materializing 634 iCloud-dataless source files that hit the initial 30-minute timeout); `rsync -anc --delete` checksum dry run exit 0 with 0 differing files; `git fsck --full` exit 0 (only the valid dangling empty blob `e69de29`; source reports the same stray `.git/objects/e6/... 2` file); `npm ci --prefer-offline --no-audit --no-fund` exit 0 (538 packages); `npx tsc --noEmit` exit 0; `npx vitest run src/lib` 13 files / 116 tests passed; ~10 GiB free (df: 10Gi avail, 95% used). Recorded in `.agents/MOVE.md` (not committed).
- `.agents/check.sh` now runs in place through `.agents/heavy.sh` when the project is outside `~/Documents` and `~/Desktop` (no mirror, no rsync); mirror copy kept only under iCloud. One stray iCloud conflict copy in `.git/objects/e6` was removed (byte-identical to the real empty-blob object).
- The iCloud copy is kept as a backup until the owner deletes it.

### 7A2 — Tooling and docs
- `.agents/check.sh` in-place behaviour outside iCloud (see 7A1).
- `SHIP_REPORT.md` updated: "Moved out of iCloud", current go-live runbook (env vars incl. Cycle 7 settings, Supabase SQL + seed, preflight, deploy smoke checks, TWA/Play Console), "Counsel review required before production" checklist, and "Content rating (Play Console IARC)" for `sc-2024-criminal-20`.
- `.agents/handoff.md` and `.agents/roadmap.md` updated.

### 7B — Code
- `NEXT_PUBLIC_SUPPORT_EMAIL` via `src/lib/support.ts`, shown on `/privacy`, `/terms` and Settings.
- `NEXT_PUBLIC_LEGAL_REVIEWED` via `src/lib/env.ts` (`isLegalReviewed()`); `src/components/legal/LegalPage.tsx` shows the draft note on `/privacy` and `/terms` until counsel signs off.
- New `src/lib/billing/plans.test.ts` pins the existing pricing in `src/lib/billing/plans.ts` (₱449 / 30 days; ₱2,499 / 270-day Bar Season Pass).
- QuAMTO licence gate in `scripts/lib/quamto-license.ts`, used by `scripts/import-quamto.ts`, `scripts/seed-bar-corpus.ts` and `scripts/preflight-go-live.ts`: import/seed refuse QuAMTO rows without `data/bar-corpus/quamto/LICENSE.json` unless `ALLOW_UNLICENSED_QUAMTO=true`; `LICENSE.example.json` template and `.gitignore`/README updates.
- Sensitive question `sc-2024-criminal-20` via `NEXT_PUBLIC_SENSITIVE_QUESTIONS` (`note` default / `hide`) in `src/lib/corpus/content-flags.ts`, wired through question API/list/search/exam-pick/study surfaces; tests in `src/lib/corpus/content-flags.test.ts`, `tests/api/sensitive-questions.test.ts`, `src/components/ExamRoom.test.tsx`, `src/components/study/StudyPages.test.tsx`, `src/components/study/useScBarDrill.test.ts`.
- `.env.example` documents the new settings.

### Gate results (Worker 7C, 25 Dec 2026 — all green, all through `.agents/check.sh`)

| # | Check | Exit | Result |
|---|---|---|---|
| 1 | `npx tsc --noEmit` | 0 | Zero TypeScript errors |
| 2 | `npm run lint` | 0 | `eslint . --max-warnings=0`: 0 errors, 0 warnings |
| 3 | `npx vitest run` | 0 | **57 test files passed, 454 tests passed** (0 failed, 0 skipped) |
| 4 | `rm -rf .next && npm run build` (demo, no env) | 0 | Next.js 15.5.31; 40 route entries (18 static, 22 dynamic); 30 static pages generated |
| 5 | `npx playwright test --workers=1` | 0 | **270/270 passed** across 12 layout projects (6 viewports × light/dark) and 3 journey projects; `/privacy` and `/terms` passed layout at all 6 viewports in light and dark; reuses the step 4 build |
| 6 | Live build + `npm run test:e2e:live` (`E2E_WORKERS=1`, placeholder Supabase env) | 0 | Build passed (30 static pages); **9/9 live signed-out tests passed** |
| 7 | Hide-mode smoke (`NEXT_PUBLIC_SENSITIVE_QUESTIONS=hide` build + `next start -p 3119`) | 0 | Build exit 0; `/exam/sc-2024-criminal-20` rendered the not-found text ("We could not find that question"), no flagged theme text in HTML; `GET /api/questions/sc-2024-criminal-20` → 404 (`not_found`); `GET /api/questions/sc-2024-criminal-19` → 200; server stopped |
| 8 | `rm -rf .next && npm run build` (restore demo, no env) | 0 | Demo build restored, 30 static pages generated |
| 9 | `npm run preflight` (no env) | 0 | `GO-LIVE READY: NO (10 missing items, 1 pending items)`; Pricing PASS; QUAMTO licence PASS (no QUAMTO data); Supabase DB probe SKIPPED (demo mode) |
| 10 | Secret scan of demo `.next/static` | 0 | 0 hits for `SUPABASE_SERVICE_ROLE`, `PAYMONGO_SECRET`, `PAYMONGO_WEBHOOK`, `GEMINI_API_KEY` and `sk_live_`/`sk_test_` across 95 files |
| 11 | Copy grep in `src` | 0 | No user-facing "Hypo", "Hypothetical", "Forms Lab", "Examplify" or "unlimited"; only `Math.hypot` (`CodalCatCompanion.tsx:374`) and two code comments matched |
| 12 | Scope check (`git status --short`) | 0 | 36 Cycle 7 files (27 modified, 9 new); untracked `.agents/MOVE.md` and `universal_multi_agent_orchestration_prompt.md` left out |

Committed as `d4734d87a78674c34389c37f4e5540d5f349b533` (`feat: pre-go-live controls for support email, counsel review, QuAMTO licence and sensitive content`).

## Cycle 8 — Pre-counsel polish pass (operator identity and refund policy on /terms)

### 8A — Code and tests
- `NEXT_PUBLIC_OPERATOR_LEGAL_NAME` and `NEXT_PUBLIC_OPERATOR_ADDRESS` added to `.env.example`, read in `src/lib/env.ts` (`getOperatorLegalName`, `getOperatorAddress`, explicit placeholders while unset), checked in `scripts/preflight-go-live.ts` (PENDING until set).
- `/terms` (`src/app/terms/page.tsx`, `src/components/legal/LegalPage.tsx`) now drafts the Operator identity and notice address and the Billing, Season Pass and refund policy sections, awaiting counsel sign-off.
- `src/app/terms/page.test.tsx` added (3 tests).
- 13 harmless `.git` iCloud conflict duplicates removed; `find .git -name "* 2*" -print` returns 0 files and `git fsck --full` exits 0.

### Gate results (Worker 8C, 25 Dec 2026 — all green, all through `.agents/check.sh`)

| # | Check | Exit | Result |
|---|---|---|---|
| 1 | `find .git -name "* 2*" -print` + `git fsck --full` | 0 | 0 duplicate files; fsck exit 0 (only valid dangling empty blob `e69de29bb2d1d6434b8b29ae775ad8c2e48c5391`) |
| 2 | `npx tsc --noEmit` | 0 | Zero TypeScript errors |
| 3 | `npm run lint` | 0 | `eslint . --max-warnings=0`: 0 errors, 0 warnings |
| 4 | `npx vitest run` | 0 | **58 test files passed, 457 tests passed** (0 failed, 0 skipped) |
| 5 | `npm run build` (demo, no env) | 0 | Next.js 15.5.31; compiled cleanly; 30 static pages generated; `/terms` built cleanly |
| 6 | `npx playwright test --workers=1` | 0 | **270/270 passed** across 12 layout projects (6 viewports × light/dark) and 3 journey projects; `/terms` passed layout/overflow/contrast (axe WCAG 2 AA) at all 6 viewports in light and dark |
| 7 | `npm run preflight` (no env) | 0 | `GO-LIVE READY: NO (10 missing items, 3 pending items)`; zero secrets printed; operator name/address PENDING |

Committed as `da46cf9b6edc1606ee856b73f419bc53c856a2d5` (`feat(legal): add operator identity and refund policy scaffolding to /terms and preflight`).
