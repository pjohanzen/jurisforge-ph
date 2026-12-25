# Handoff State

- **active_lead**: Opus 5.5 High
- **standby_lead**: Gemini Neon High
- **worker_model**: `opencode-go/deepseek-v4.1-flash` (DeepSeek V4.1 Flash 1214), variant `high`
- **current_branch**: `ship/production-release`
- **last_green_commit**: `666fce0`
- **rollback points**: `f5eec37` (tag `checkpoint-pre-ship`), `114d43a`
- **current_cycle**: 4
- **status**: RUNNING
- **in_flight_or_open_defects**: Cycle 4 in progress: 4A live-mode signed-out verification and CSP check; 4B tablet touch-nav label alignment and auth-page notice layout; 4C adversarial review of the client data-loss fixes D2-01/03/04/05/09/13 (never independently reviewed), report at `docs/qa/C4-client-data-review.md`.
- **next_exact_action**: When the Cycle 4 workers report: lead reviews the diffs, then a Cycle 5 fix round for the C4 tickets (owner split: exam rooms and exam components / store and session), then a full QA gate.
- **owner_decisions_pending**: real keys in `.env.local` and Vercel; confirm pricing; licensed QuAMTO copy; support email (`NEXT_PUBLIC_SUPPORT_EMAIL`); counsel review of the privacy and terms pages; Play content rating (question `sc-2024-criminal-20` describes sexual abuse of a minor); move the project out of iCloud-synced Documents.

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
12. The project lives in iCloud-synced Documents: run every check through `.agents/check.sh`, with one heavy command at a time.

## Handoff log

- 2026-12-25 15:55 PST, Gemini Neon High -> Opus 5.5 High, reason: user switched the lead model with the bidirectional failover prompt.
