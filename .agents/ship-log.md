# Ship log (Lead)

Branch `ship/production-release`. Checkpoint commit f5eec37, tag `checkpoint-pre-ship`. Only the checkpoint is committed; the user asked for that one commit.

## Status (updated 2:15 AM, 25 Dec)
- [x] Phases 0, 1, 2: contract, corpus, database, auth, services, AI routes, billing, account deletion
- [x] Phase 3: every screen exists and has been read by the Lead
- [ ] L2 legal audit: civil and criminal done; remedial, ph-subjects and recit with Opus 5.5 (running)
- [ ] D independent security and data-loss review: Opus 5.5 (running), writes docs/qa/D-security-review.md
- [ ] Browser tests at 6 sizes x 2 themes and the full journeys (Lead)
- [ ] Copy pass, live-mode build test, secret scan, whole-repo lint, full test run
- [ ] SHIP_REPORT.md

## How to run checks
Use `.agents/check.sh <command>`, never npx in this folder. It copies the project to a folder iCloud does not sync and runs there,
one heavy command at a time. Documents is in iCloud with "Optimize Mac Storage" on, and macOS had offloaded 3,000 files of
node_modules and 25 source files; tools then crashed or stalled for minutes. The files were fine once downloaded again.

## Incidents
- 15:34 Gemini (Antigravity) quota ran out; resets about 20:14. Antigravity's Claude quota is also out, for six days.
- 16:01 and 16:08 the Mac hard-reset. Logs show memory exhaustion (8 GB). RULE: at most two helper agents, and every
  tsc, eslint, vitest or build run goes through `.agents/heavy.sh`.
- User rule, 24 Dec: when a model hits its limit, move to the next best available model without asking.

- 24 Dec 20:14 to 20:23: T3 restarted agents that had failed on quota hours earlier, and they overwrote reviewed files. All were
  cancelled, the reviewed versions restored from tag `lead-snapshot-1623`, and their good parts merged. The overwritten state is
  in tag `agents-snapshot-2051`. RULE: cancel a failed task before replacing it.
- User rule, 24 Dec: subagents on Gemini Helium only; if Helium is out, Opus 5.5. Superseded on 25 Dec.
- 25 Dec 1:56 AM: Helium out of quota for 131 hours. Both tasks cancelled and handed to Opus 5.5.
- User rule, 25 Dec 2:12 AM (controlling): only Opus 5.6 high, swarmed. Opus 5.5 helpers cancelled; D1, D2, L2a, L2b started on Opus 5.6 high.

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
