# JurisForge PH — Ship Report

Date: 25 December 2026
Repository: `/Users/pjohanzen/Documents/stuff/Law App`
Branch: `ship/production-release`
Rollback checkpoint: commit `f5eec37` (`tag: checkpoint-pre-ship`)

## 1. Release Status & Rollback Point

**Status: READY TO SHIP — all automated release gates pass.**

- Branch: `ship/production-release`
- Checkpoint commit: `f5eec37` — `checkpoint: pre-ship frontend` (tag: `checkpoint-pre-ship`)
- Working tree: contains the completed Cycle 1, 2, 3, 3b, and 3c changes, ready for the user to commit and deploy. No application or test code was changed by Worker C during this final re-check; only `SHIP_REPORT.md`, `.agents/progress.md`, and `.agents/roadmap.md` were written.
- Rollback: restore or check out tag `checkpoint-pre-ship` (`f5eec37`) to return to the pre-ship frontend baseline. The delivered feature work lives in the working tree and has not been committed by the agents.

## 2. Agent Collaboration & Model Usage Log

### Current ship cycle (Cycles 1, 2, 3, 3b, 3c)

| Role | Model / harness | Scope |
|---|---|---|
| Lead Architect / Planner / Reviewer | Gemini Neon High | Planning, briefs, architectural rulings, review only — zero direct code edits |
| Execution & QA Workers (Backend/AI, Frontend/Store, Database/Auth, Study Surfaces, QA) | DeepSeek V4.1 Flash 1214 High via OpenCode | Code implementation, fixes, tests, browser QA, security/copy/asset audits across Cycles 1, 2, 3, 3b, 3c |
| Final QA Re-Check & Ship Report (Worker C) | DeepSeek V4.1 Flash 1214 High via OpenCode | Re-ran all gates and wrote this report |

### Prior history (from `.agents/ship-log.md` and `docs/qa/`)

- **Phase 0–3 build**: contract, 588-question SC Bar corpus, database schema/RLS, auth, services, AI routes, billing, account deletion, and all screens. Work was built with Gemini/Antigravity and Opus 5.6 High (swarmed) under the Lead after earlier model quotas were exhausted; the Lead maintained `.agents/ship-plan.md` and reviewed every screen.
- **Legal audits (L1/L2)**: independent citation audits of bundled practice material and codals. Results are in `docs/legal-audit/L1.md`, `docs/legal-audit/L2.md`, `docs/legal-audit/L2-remedial-ethics.md`, and `docs/legal-audit/L2-subjects-recit.md`.
- **Independent security/data-loss reviews (D1/D2)**: server review (`docs/qa/D1-server-review.md`: 0 blockers, 3 high, 6 medium, 9 low), client review (`docs/qa/D2-client-review.md`: 0 blockers, high/medium findings), and the D security review (`docs/qa/D-security-review.md`). All high and medium findings from D1/D2 were fixed and covered by proof tests in `tests/review/`.
- **Operational incidents recorded in `.agents/ship-log.md`**: quota exhaustion, two memory-exhaustion hard resets under an 8 GB machine, and an agent-overwrite recovery from tag `lead-snapshot-1623`. Mitigations adopted: at most two helper agents, serialized heavy checks via `.agents/check.sh`/`.agents/heavy.sh`, and cancel-before-replace for failed tasks.

### Key architectural & product rulings

1. **Repository**: ran `git init` for the requested checkpoint (the folder had no repo).
2. **Free/Pro limits**: Free 6 essays, 3 questions, 1 study pack per day; Pro 60/30/10. Free tier fits one Mini Mock.
3. **Pricing**: PHP 449 and PHP 2,499 from `docs/product-roadmap.md`. Season Pass length of 270 days is an agent choice and **requires owner confirmation**.
4. **Payments**: one-time PayMongo checkouts (GCash/Maya/QRPh), not subscriptions.
5. **API compatibility**: kept existing paths `/api/exam/grade`, `/api/exam/generate`, `/api/practice-lab/generate`.
6. **QuAMTO copyright**: importer only, because UST holds the copyright. No QuAMTO text ships.
7. **Official questions have no official answers**: AI study answers are labelled as unofficial/AI study answers.
8. **Default AI model**: `gemini-3.8-flash` (since `gemini-2.5-flash` was retired 1 Dec 2026); overridable by env.
9. **Migrations**: `001_initial_schema.sql` left untouched; `002_production_schema.sql` is additive.
10. **Corpus source of truth**: `data/bar-corpus/` is authoritative; the database copy exists only for vector search.
11. **Webhook timing**: PayMongo timestamps accepted for 3 days; event IDs make replays no-ops.
12. **Citation guard**: the AI may name only cases found in the question bank, codals, or corpus; case names are guarded as well as docket numbers.
13. **Importer etiquette**: the importer identifies itself honestly; SC Judiciary 403 responses are not bypassed.
14. **Search during exams**: Cmd+K search is disabled during timed exams.
15. **Onboarding skip**: skipping onboarding stores only that it was skipped, not invented choices.
16. **Mode behaviour**: demo mode is local-only; live mode never falls back to fake grades/questions. In production demo mode, a Gemini key is not used as an open proxy.

## 3. Backend, Schema, Corpus & Security Summary

- **SC Bar corpus**: **588 official SC Bar questions (2022–2026)** across 32 official question papers, verified by extracting each PDF with two independent PDF libraries and checking expected counts, contiguous numbering, unique IDs, hashes, and absence of header/footer residue. Provenance and URL manifests are in `data/bar-corpus/`.
- **QuAMTO**: importer-only (`scripts/import-quamto.ts`); no copyrighted QuAMTO text is included.
- **Database**: `supabase/migrations/002_production_schema.sql` adds production tables, RLS on every table, explicit column grants, `consume_usage` / `refund_usage` / `apply_checkout_payment` functions, HNSW vector index, and column-size/clock constraints. Hosted-Supabase compatibility with `vector` in the `extensions` schema is tested.
- **AI route hardening**: `/api/exam/grade`, `/api/exam/generate`, and `/api/practice-lab/generate` enforce same-origin, auth, typed parsing (NUL/lone-surrogate sanitization), quota/burst limits, idempotent attempt IDs, timeout/error handling, and refunds only on genuine AI failure without resetting burst accounting.
- **Grading integrity**: hardened `citation-guard.ts` (case names, docket variants, `In re`/`Matter of`, `UDK-`, `OCA IPI`, SCRA/Phil. forms) and `stripProvenanceClaims` across AI outputs; client-supplied question fields are excluded from the verified citation allowlist.
- **Billing**: PayMongo checkout/webhook with livemode matching (`sk_live_` vs `sk_test_`), HMAC verification, 3-day replay window, duplicate event protection, amount/checkout matching, and transactional Pro grants.
- **Account/deletion**: `DELETE /api/account` requires `{confirm:"DELETE"}`, deletes the auth user with cascades, clears linked essay draft content in sessions, and leaves billing rows without user identifiers.
- **Security/data-loss fixes**: D1-01, D1-02, D1-03, D1-04, D1-05, D1-06, D1-07, D1-08, D1-09, D1 Low #1/#2/#3/#6/#8 and D2-01 through D2-13 (all high/medium plus targeted low items) are fixed and covered by `tests/review/` proof tests (D1 and D2 high/medium fixes verified).

## 4. Frontend & Play Store Readiness Summary

- **Auth surfaces**: `/login`, `/signup`, `/reset-password`, `/auth/callback`, `/auth/signout`, with safe redirect handling (`safe-next`), expired-session protection, and setup notices when live-mode keys are missing.
- **Onboarding**: 30-second onboarding flow; skipping records only the skip.
- **Settings/account**: `/settings` with profile preferences and Delete Account flow; sign-out clears the cached account copy while preserving unfinished drafts and explains retention on `/privacy`.
- **Monetization**: `/upgrade` plan page with honest pricing/limits and PayMongo checkout; quota errors open the upgrade dialog.
- **Legal**: `/privacy` (RA 10173 rights and sign-out cache disclosure) and `/terms`, with support contact from env.
- **Exam integrity/drafts**: multi-tab/multi-device draft protection for essays and booklets, per-attempt IDs stored before requests, retry deduplication, and restore-on-refresh for answers and timers.
- **Practice Lab**: per-pack question IDs (`plq-${packId}-N`) plus legacy `plq-N` disambiguation; AI study answers and demo structure checks are clearly labelled and never called official answers or PASSED legal checks.
- **Codal Cat**: unified, uncropped, draggable floating popover across all viewports; hidden during timed exams; no duplicate cats on Overview.
- **PWA / Play Store assets**: `src/app/manifest.ts`, `public/icons/` (192/512 and maskable variants), `icon.png`, `apple-icon.png`, and `/.well-known/assetlinks.json` driven by `ANDROID_TWA_PACKAGE` / `ANDROID_TWA_SHA256`.
- **Copy/design invariants**: banned copy (`hypo`, `hypothetical`, `Forms Lab`, `Examplify`) absent from student-facing code; no forbidden Sparkles/Wand icons; no QuAMTO/Bar-source misrepresentation.

## 5. Exact QA Gate Results

All commands were run in the project root through `.agents/check.sh` (mirrored outside iCloud) on 25 Dec 2026.

### Final Cycle 3c re-check gates

| # | Command | Exit code | Verified result |
|---|---|---|---|
| 1 | `.agents/check.sh npx tsc --noEmit` | **0** | Zero TypeScript errors |
| 2 | `.agents/check.sh npm run lint` | **0** | `eslint . --max-warnings=0` — 0 errors, 0 warnings (`postcss.config.mjs` warning resolved) |
| 3 | `.agents/check.sh npx vitest run` | **0** | **39 test files passed, 349 tests passed** (0 failed, 0 skipped) |
| 4 | `.agents/check.sh npm run build` | **0** | Next.js 15.5.31 production build compiled successfully; **37 route entries** emitted (16 static, 21 dynamic), 28 static pages generated; shared First Load JS 103 kB |
| 5 | `.env.example` + secret scan | **0** | Every required variable is documented (see checklist); no real secrets in client/tracked/untracked code; `.env*` ignored except `.env.example` |

**Gate 5 details**

- Required env vars referenced by runtime code are all listed in `.env.example`: `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (legacy alias `NEXT_PUBLIC_SUPABASE_ANON_KEY` documented), `SUPABASE_SERVICE_ROLE_KEY` (alias `SUPABASE_SECRET_KEY` documented), `NEXT_PUBLIC_AUTH_GOOGLE`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_EMBEDDING_MODEL`, `PAYMONGO_SECRET_KEY`, `PAYMONGO_WEBHOOK_SECRET`, `ANDROID_TWA_PACKAGE`, `ANDROID_TWA_SHA256`, `NEXT_PUBLIC_SUPPORT_EMAIL`.
- Secret scan (`sk_live_`, `sk_test_`, `AIza...`, JWT/service-role tokens, `whsec_`, PayMongo key assignments) found only non-secret test placeholders (`sk_test_1`, `sk_live_123`, `whsk_test_1`, etc.) inside test files. No `.env` or `.env.local` is tracked.
- Working tree contains no unintended secret files; `.env.example` is the only env file present and is safe to commit.

### Prior Cycle 3 full QA results (unchanged runtime code)

- **Playwright**: **270/270 passed** across all 6 viewports (344, 360, 412, 768, 1024, 1440) × Light/Dark layout projects, plus the 3 journey projects (360, 768, 1440). Includes overflow, tap-target, 16px input, axe accessibility, and console/page error checks.
- **Security audit**: passed — secret scan clean, env var hardening, RLS/function tests passing, live/demo separation verified.
- **Copy audit**: passed — banned copy absent, no invented citations/Bar years/QuAMTO claims.
- **Asset audit**: passed — icons, manifest, assetlinks route, and bundle checks clean.
- **Worker A Cycle 3b/3c fixes** (no runtime code touched):
  - `postcss.config.mjs` lint warning fixed by assigning config to a variable before default export.
  - `src/components/ExamRoom.test.tsx` ThemeCycleButton mock completed.
  - `tests/api/grade.test.ts` enforceWriteLimit mock completed.

## 6. Owner Decisions Needed & Exact 5-Step Go-Live Checklist

### Owner decisions to confirm before charging users

1. **Season Pass duration**: current implementation = **270 days** (chosen by the team; not specified in `docs/product-roadmap.md`).
2. **Pricing**: current implementation = **PHP 449** and **PHP 2,499** (from the product roadmap). Confirm these before enabling live PayMongo.

### Go-live checklist (exact order)

**Step 1 — Set production environment variables** in `.env.local` / Vercel:

```
NEXT_PUBLIC_SITE_URL=https://<your-production-domain>
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable key>
SUPABASE_SERVICE_ROLE_KEY=<server-only service role key>
NEXT_PUBLIC_AUTH_GOOGLE=true|false
GEMINI_API_KEY=<server-only Gemini API key>
GEMINI_MODEL=gemini-3.8-flash
GEMINI_EMBEDDING_MODEL=gemini-embedding-001
PAYMONGO_SECRET_KEY=<sk_live_...>
PAYMONGO_WEBHOOK_SECRET=<webhook secret from PayMongo>
ANDROID_TWA_PACKAGE=<Play package id>
ANDROID_TWA_SHA256=<Play App Signing SHA-256 fingerprint(s)>
NEXT_PUBLIC_SUPPORT_EMAIL=<reachable support email>
```

**Step 2 — Provision Supabase**: apply `supabase/migrations/002_production_schema.sql` (leave `001` untouched; `002` is additive/re-runnable-in-effect), then verify Auth redirect URLs (`/auth/callback`) and email templates in the Supabase dashboard.

**Step 3 — Seed the official corpus**: run `scripts/seed-bar-corpus.ts` (with the Supabase service role and Gemini embedding key configured) to seed the **588 SC Bar questions (2022–2026)** into `bar_questions` for vector search. The disk corpus remains the source of truth.

**Step 4 — Configure live PayMongo**: install the `sk_live_` secret key and register the webhook endpoint `/api/billing/paymongo/webhook`; copy the returned webhook secret into `PAYMONGO_WEBHOOK_SECRET`. Verify livemode matching by confirming a live event is applied and a test event is ignored.

**Step 5 — Deploy and package**: deploy to Vercel, verify `/.well-known/assetlinks.json` and `/manifest.webmanifest` resolve on the production domain with the configured TWA values, then wrap for Google Play via Bubblewrap/TWA and upload the Android App Bundle.
