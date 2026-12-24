# Ship log (Lead)

Branch `ship/production-release`. Checkpoint commit f5eec37, tag `checkpoint-pre-ship`. Only the checkpoint is committed; the user asked for that one commit.

## Status (updated 16:20 PST, 24 Dec)
- [x] Phase 0: audit, contract, shared UI pieces, dependencies, lint config
- [x] Corpus: 588 official SC Bar questions, 2022 to 2026, checked against a second PDF library
- [x] Database, RLS, auth (Neon A2, reviewed and corrected by Lead). `tests/db` passes
- [x] Services, AI routes, quotas, billing, account deletion (Neon B partly; Lead finished). `tests/api` passes
- [x] Account screens: shell, account menu, search, settings, upgrade, privacy, terms, manifest, icons, errors (Neon C1 partly; Lead finished)
- [ ] C2a Exam Room and Review: Sonnet 5.6, running
- [ ] L1 legal audit (Political, Commercial/Tax, Labor): Sonnet 5.6, running
- [ ] QUEUED, start one when one finishes: C2b sprints · C3a Overview + Practice Lab · C3b Subjects, Progress, History · L2 legal audit (Civil, Criminal, Remedial)
- [ ] Integration: tsc, lint, all tests, build
- [ ] D adversarial QA at 6 viewports x 2 themes, then fixes
- [ ] Copy pass (Hydrogen after 20:14, else Haiku 5.5)
- [ ] SHIP_REPORT.md

## Incidents
- 15:34 Gemini (Antigravity) quota ran out; resets about 20:14. Antigravity's Claude quota is also out, for six days.
- 16:01 and 16:08 the Mac hard-reset. Logs show memory exhaustion (8 GB). RULE: at most two helper agents, and every
  tsc, eslint, vitest or build run goes through `.agents/heavy.sh`.
- User rule, 24 Dec: when a model hits its limit, move to the next best available model without asking.

## Rulings (decision, why, cost if wrong)
1. Ran `git init` for the requested checkpoint: the folder had no repo. Cost: none, delete .git.
2. Free 6 essays, 3 questions, 1 pack per day; Pro 60/30/10. Free must fit one Mini Mock. Change in src/lib/billing/plans.ts.
3. Prices from docs/product-roadmap.md (PHP 449 and 2,499). Season pass length of 270 days is our choice; the roadmap gives none. OWNER MUST CONFIRM.
4. Payments are one-time, not subscriptions: simplest honest PayMongo flow for GCash/Maya/QRPh.
5. Kept existing API paths (/api/exam/grade, /api/exam/generate, /api/practice-lab/generate).
6. QuAMTO: importer only, because UST holds the copyright. No QuAMTO text ships.
7. Real SC Bar questions carry no official answer, so AI study answers are labelled as such.
8. Default model gemini-3.8-flash: gemini-2.5-flash was retired 1 Dec 2026 (Google deprecations page).
9. Migration 001 left untouched in case it was applied somewhere; 002 is additive.
10. Edits stay uncommitted on the branch until the user asks for a commit.
11. The files in data/bar-corpus are the source of truth for official questions. The database copy exists only for vector search.
12. PayMongo webhook timestamps are accepted for 3 days: retries run for days and each event applies once. Cost: none, replays are no-ops.
13. The AI may name only cases found in our bank, codals or corpus. Case names are guarded as well as docket numbers.
14. The importer identifies itself honestly. sc.judiciary.gov.ph started refusing scripts (403) and we do not disguise ours as a browser.
15. Search (Cmd+K) is off during timed exams.
16. Skipping onboarding saves no choices on the student's behalf, only that it was skipped.
