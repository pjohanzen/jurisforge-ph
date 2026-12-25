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
