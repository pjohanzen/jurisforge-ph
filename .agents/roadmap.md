# JurisForge PH: prioritized ship backlog

Source: `.agents/ship-log.md`, `docs/qa/D1-server-review.md`, `docs/qa/D2-client-review.md`.
Ranked by impact on security, data loss, grading accuracy, and legal accuracy.

## P0 — Cycle 1 (high and medium security, data-loss, accuracy fixes) — COMPLETE

- **D1-03 / D2-02 Practice Lab ID collisions**: unique `plq-${packId}-${i + 1}` ids for new AI packs; disambiguate legacy `plq-N` essay snapshots in `getUserLibrary`; browser half adopts per-pack ids and keeps legacy drafts/progress safely.
- **D1-06 citation guard hardening + D1 Low #1 / #3**: catch and strip unverified citation forms (`G.R. No.:`, `G.R. Number`, `G.R. #`, `UDK-`, `OCA IPI`, `N SCRA N`, `N Phil. N`, `In re X`, `Matter of X`, uppercase `V.`/`VS.`); stop trusting client `suggestedAnswer` / `factPattern` in the grading allowlist; strip Bar-year and QuAMTO provenance claims from grading output.
- **D2-07 Criminal Procedure subject inference**: infer `crim.*proc` as `remedial-ethics` before the criminal rule; match short tokens `ip`, `pil`, `sec` on word boundaries so ordinary subjects are not misclassified.
- **D1-08 deleteEssay clears linked session drafts**: blank the matching question's `answer`, `scratchpad`, and `highlights` in `exam_sessions.drafts` when an essay is deleted, including submitted sessions.
- **D2-06 AI study answer labeling**: show AI study answer labels on AI/Practice Lab outlines in Review and History.
- **D2-11 Demo sprint PASSED badge fix**: do not mark a local structure check as PASSED; label it as a structure check.
- **D2-08 sign-out cache cleanup**: remove the cached `jurisforge-study-v4:{user}` account copy on sign-out while preserving unfinished drafts and explaining retention in the privacy page.
- **D2-12 store hydration merge**: merge a late `/api/me/library` download with work saved while the download was in flight instead of dropping it.

## P1 — Cycle 2 (verification and remaining medium/low hardening) — COMPLETE

- Verify D1-02 (`essays.ts` foreign-key 23503 retry and `refund_usage` window/refund caps) and D1-07 (burst limits for writes that skip AI plus payload-size constraints) end to end, including migration re-application and HTTP proof tests.
- D1 Low #2: enforce draft `attemptId` belongs to the same question in session reports; cap `remaining_seconds` at `total_time_seconds`.
- D1 Low #6: `/auth/signout` must not leave session cookies behind when sign-out fails.
- D1 Low #8: validate question ids so `GET /api/questions/%00` returns 404 instead of 500.
- D2 Low #3: Codal Cat empty-state copy must not show a 75% gap or weakest pillar before any graded essay exists; exclude local checks.
- D2 Low #7: render review dates in Philippine time (`Asia/Manila`) instead of the device time zone.
- D2 Low #11: Command Palette Mini Mock must show the daily-limit warning before starting.
- D2 Low #12: Command Palette must close after starting a session.
- D2 Low #13: ExamStatus sign-in action must return the student to the question.
- D2 Low #14: remove em dashes in `AlacMascotCoach.tsx` / `CodalCatCompanion.tsx` and exclamation marks in `CodalCatCompanion.tsx`.

## P2 — Cycle 3 (full QA gate and ship report) — COMPLETE (verified Cycle 3c, 25 Dec 2026)

- [x] Run full `tsc --noEmit` (exit 0), `eslint --max-warnings=0` (exit 0, 0 warnings), the complete Vitest suite (**39 files / 349 tests passed**, exit 0), and `next build` (exit 0; Next.js 15.5.31, **37 route entries**, 28 static pages generated).
- [x] Playwright visual and layout matrix across 6 viewports x 2 themes: 344px, 360px, 412px, 768px, 1024px, 1440px, including overflow, tap-target, and 16px input checks — **270/270 passed** plus 3 journey projects (360, 768, 1440).
- [x] Security, copy, and asset audits: secret scan clean (only test placeholders), zero banned copy (`hypo`, `hypothetical`, `Forms Lab`, `Examplify`), zero fabricated G.R. numbers / cases / Bar years / QuAMTO claims, zero forbidden icons or gradients; `.env.example` documents all required variables.
- [x] Non-runtime blockers QA-1 (`postcss.config.mjs`), QA-2 (`ExamRoom.test.tsx` ThemeCycleButton mock), QA-3 (`tests/api/grade.test.ts` enforceWriteLimit mock) fixed by Worker A with no runtime code changes and re-verified in Cycle 3c.
- [x] `SHIP_REPORT.md` written with commands run, results, remaining owner decisions, and rollback point (`f5eec37`, tag `checkpoint-pre-ship`).

## Cycle completion status

- **Cycle 1 (P0 fixes): COMPLETE** — all P0 fixes landed and verified (see progress.md).
- **Cycle 2 (Lead review fixes + remaining hardening): COMPLETE** — all listed D1/D2 low items verified.
- **Cycle 3 / 3b / 3c (QA, blocker fixes, final re-check): COMPLETE** — `tsc` exit 0, `eslint` exit 0 (0 warnings), Vitest 39 files / 349 tests passed, `next build` exit 0 (37 route entries), Playwright 270/270 across 6 viewports × Light/Dark + 3 journeys; ready for user commit and deploy.
- **Cycle 4 / Cycle 5 (Opus 5.5 High lead — live verification, layout, C4 review and fixes): COMPLETE** — commit `6cfa8ae`; gates green (see progress.md): `tsc` exit 0, `eslint` exit 0 (0 warnings), Vitest 49 files / 410 tests passed, demo build exit 0 (40 route entries), Playwright 270/270, live build + 9/9 live signed-out tests, secret scan and copy grep clean.

## Cycle 4 (Opus 5.5 High lead) — COMPLETE

- **4A**: Live-mode signed-out verification and CSP check — complete (live Playwright spec, public `/api/health` + `/robots.txt` + `/sitemap.xml`, one shared same-origin check, `X-Frame-Options: DENY`).
- **4B**: Tablet touch-nav label alignment and auth-page notice layout — complete.
- **4C**: Adversarial review of the client data-loss fixes D2-01/03/04/05/09/13 (never independently reviewed) — report at `docs/qa/C4-client-data-review.md`; tickets C4-01..C4-10 filed.

## Cycle 5 (Opus 5.5 High lead) — COMPLETE

- **5A**: Fixed C4-01..C4-10 across exam rooms/components and store/session; all C4 review tests green.
- **5B**: Lead-review follow-ups: one shared same-origin check, public `/api/health`/`/robots.txt`/`/sitemap.xml`, `X-Frame-Options: DENY`.
- **5B-fix**: Foreground session probe runs once per load (not on every navigation; caught in lead review).
- **Gate (Worker 5C, commit `6cfa8ae`)**: `tsc --noEmit` exit 0; `npm run lint` exit 0 (0 warnings); Vitest 49 files / 410 tests passed; demo build (no env) exit 0 (40 routes, 30 static pages); Playwright 270/270 passed (reuses demo build); live build + 9/9 live signed-out tests passed; demo build restored; secret scan and copy grep clean; scope 29 files, all Cycle 4/5.

## Cycle 6 (Opus 5.5 High lead) — COMPLETE

- **6A**: Server `public.save_session_drafts` with row lock, per-question `rev` save count and `baseRev` conflicts; sessions service, contracts, domain types and `/api/sessions/[id]` route updated.
- **6B**: Client sends per-question `baseRev`, keeps the other version on conflict and resends the student's text.
- **6B-fix**: Always send `baseRev` (caught in lead review).
- **Gate (Worker 6C)**: `tsc --noEmit` exit 0; `npm run lint` exit 0 (0 warnings); Vitest 52 files / 432 tests passed; demo build (no env) exit 0 (40 routes, 30 static pages); Playwright 270/270 passed; live build + 9/9 live signed-out tests passed; demo build restored; secret scan clean; migration re-apply covered by `tests/db/rls-and-schema.test.ts:137`; scope 11 files, all Cycle 6.

## Open / next

1. **P2**: A draft written while signed out is adopted by the next account to sign in (only reachable after a mid-essay sign-in expiry in live mode).
2. **P2**: An old auth-resume record without `ownerId` is rejected for everyone.
3. **Owner decisions pending**: real keys in `.env.local` and Vercel; confirm pricing; licensed QuAMTO copy; support email (`NEXT_PUBLIC_SUPPORT_EMAIL`); counsel review of the privacy and terms pages; Play content rating (question `sc-2024-criminal-20` describes sexual abuse of a minor). Done: project moved out of iCloud to `/Users/pjohanzen/Dev/jurisforge-ph`, pending deletion of the iCloud backup by the owner.

## Cycle 7 (pre-go-live owner prep) — COMPLETE

- 7A1 (move out of iCloud, verified): project at `/Users/pjohanzen/Dev/jurisforge-ph`; rsync checksum dry run 0 differing files (380 tracked files); `git fsck --full` exit 0 (only valid dangling empty blob); `npm ci` 538 packages; `tsc` and 13 files / 116 lib tests passed. iCloud copy kept as backup until owner deletes it.
- 7A2 (tooling/docs): `.agents/check.sh` runs in place through `.agents/heavy.sh` outside iCloud (mirror kept only under iCloud); stray iCloud conflict copy in `.git/objects/e6` removed; `SHIP_REPORT.md` updated with Moved out of iCloud, current go-live runbook, Counsel review required before production, and Content rating (Play Console IARC); handoff and roadmap updated.
- 7B (code): new settings `NEXT_PUBLIC_SUPPORT_EMAIL`, `NEXT_PUBLIC_LEGAL_REVIEWED`, `NEXT_PUBLIC_SENSITIVE_QUESTIONS`, `ALLOW_UNLICENSED_QUAMTO`; `/privacy` and `/terms` draft banner until counsel sign-off; content note/hide for `sc-2024-criminal-20`; QuAMTO licence guard; pricing test.
- **Gate (Worker 7C, commit `d4734d8`)**: `tsc --noEmit` exit 0; `npm run lint` exit 0 (0 warnings); Vitest 57 files / 454 tests passed; demo build (no env) exit 0 (40 routes, 30 static pages); Playwright 270/270 passed; live build + 9/9 live signed-out tests passed; hide-mode smoke (`/api/questions/sc-2024-criminal-20` 404, `...-19` 200, exam page not-found text); demo build restored; preflight exit 0 (`GO-LIVE READY: NO (10 missing items, 1 pending items)`); secret scan 0 hits; copy grep clean; scope 36 files, all Cycle 7.

### Fixed in Cycle 6

- **P1 (fixed)**: Cross-device edits to the same booklet question were last-write-wins with no warning; `save_session_drafts` now uses a per-question `rev` and `baseRev` conflict token in the session PATCH contract.
