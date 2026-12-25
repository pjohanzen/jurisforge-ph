# Handoff State

- **active_lead**: Gemini Neon High
- **standby_lead**: Opus 5.5 High
- **worker_model**: `opencode-go/deepseek-v4.1-flash` (DeepSeek V4.1 Flash 1214), variant `high`
- **current_branch**: `ship/production-release`
- **last_green_commit**: `da46cf9b6edc1606ee856b73f419bc53c856a2d5`
- **rollback points**: `f5eec37` (tag `checkpoint-pre-ship`), `114d43a`
- **current_cycle**: 8
- **status**: READY_TO_SHIP
- **in_flight_or_open_defects**: none blocking; P2 items in roadmap
- **next_exact_action**: Owner go-live steps in SHIP_REPORT.md (keys, Supabase SQL + seed, preflight, counsel sign-off, IARC rating); Cycle 8 complete and green, P2 items in roadmap
- **owner_decisions_pending**: real keys in `.env.local` and Vercel; confirm pricing; licensed QuAMTO copy; support email (`NEXT_PUBLIC_SUPPORT_EMAIL`); counsel review of the privacy and terms pages; Play content rating (question `sc-2024-criminal-20` describes sexual abuse of a minor). Done: project moved out of iCloud to `/Users/pjohanzen/Dev/jurisforge-ph` (pending deletion of the iCloud backup by the owner).

## Locked decisions

1. Apple Tactile Craft design system; light and dark parity; no nested cards; no gradients, neon, sparkle or wand icons.
2. No user-facing "Hypo", "Hypothetical", "Forms Lab", "Examplify" or "unlimited" (Pro limits are fair-use caps).
3. SPJI Bar weights 15/20/20/10/10/25 (Political, Commercial & Tax, Civil, Labor, Criminal, Remedial & Ethics); 75% passing mark.
4. Never fabricate G.R. numbers, case names, Bar years or QuAMTO entries; the citation guard strips unverified citations; AI output is labelled as AI.
5. Demo mode ONLY when `NEXT_PUBLIC_SUPABASE_URL` is unset; `npm run build` must never crash when keys are missing.
6. Practice Lab stays intact. Codal Cat stays uncropped and draggable, with one un-dimmed floating popover at every viewport, no duplicates on Overview, and quiet in timed exams.
7. `scrollWidth <= innerWidth` at 344, 360, 412, 768, 1024 and 1440; mobile inputs at least 16px; tap targets at least 44px; valid PWA manifest and viewport export.
8. Migration `002_production_schema.sql` has never been applied live, so edit it in place. Never edit `001`. There are no live users, so no data migrations.
9. Refunds are capped at 12 per user per Manila day; a failed save refunds the daily quota but not the per-minute count. A PayMongo livemode mismatch gets 200 + warning with no grant; an unknown checkout gets 500 so PayMongo retries. Library pages are at most 100 essays with an opaque cursor, and a malformed cursor gets 400.
10. In a Play Store TWA (start URL `/?source=twa`), PayMongo checkout is hidden; the web keeps PayMongo. The web manifest `start_url` stays `/?source=pwa`.
11. Pricing PHP 449 / 30 days and PHP 2,499 / 270-day season pass are PENDING owner confirmation.
12. Project lives at /Users/pjohanzen/Dev/jurisforge-ph (moved out of iCloud on 25 Dec 2026; the iCloud copy is a backup until the owner deletes it). .agents/check.sh runs in place.

## Handoff log

- 2026-12-25 15:55 PST, Gemini Neon High -> Opus 5.5 High, reason: user switched the lead model with the bidirectional failover prompt.
- Cycles 4-5 green under Opus 5.5 High (commit `6cfa8ae`; all gates green, Worker 5C).
- Cycle 6 green under Opus 5.5 High; READY_TO_SHIP pending owner decisions
- 2026-12-25: Cycle 7 RUNNING (pre-go-live owner prep). 7A2 tooling/docs (check.sh runs in place outside iCloud, stray git conflict copy removed, SHIP_REPORT runbook/counsel/IARC sections, handoff/roadmap) and 7B code in progress; next 7C QA gate and commit.
- 2026-12-25: Cycle 7 COMPLETE and green under Opus 5.5 High (commit `d4734d8`; Worker 7C gates all green: tsc 0, lint 0, Vitest 57 files / 454 tests, demo build 0 (40 routes, 30 static pages), Playwright 270/270, live build + 9/9 live signed-out tests, hide-mode smoke 404/200, demo build restored, preflight 0 (`GO-LIVE READY: NO (10 missing items, 1 pending items)`), secret scan 0 hits, copy grep clean, scope 36 files). Status READY_TO_SHIP; next: Owner go-live steps in SHIP_REPORT.md.
- 2026-12-25: Opus 5.5 High -> Gemini Neon High (Cycle 8 pre-counsel polish pass complete and green, commit da46cf9, all QA gates passed)
