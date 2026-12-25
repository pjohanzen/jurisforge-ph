# JurisForge PH — Ship Report

Date: 25 December 2026
Repository: `/Users/pjohanzen/Documents/stuff/Law App`
Branch: `ship/production-release`
Verified pre-hardening checkpoint: commit `114d43a` (`chore(release): verified production release checkpoint before TWA hardening`)
Previous rollback checkpoint: commit `f5eec37` (`tag: checkpoint-pre-ship`)

## 1. Release Status & Rollback Point

**Status: READY TO SHIP — all automated release gates pass, including the Launch & Google Play TWA Hardening Pass.**

- Branch: `ship/production-release`
- Verified pre-hardening checkpoint: `114d43a` — `chore(release): verified production release checkpoint before TWA hardening`, containing the fully verified Cycle 1, 2, 3, 3b, and 3c release.
- Earlier rollback point: `f5eec37` — `checkpoint: pre-ship frontend` (tag: `checkpoint-pre-ship`).
- Working tree: contains the Launch & Google Play TWA Hardening Pass additions on top of `114d43a`, pending commit and deploy. No application or test code was changed by Worker C during the final QA re-check; only `SHIP_REPORT.md` and `.agents/progress.md` were updated after every gate passed.
- Rollback: restore or check out commit `114d43a` to return to the verified pre-hardening production release checkpoint, or tag `checkpoint-pre-ship` (`f5eec37`) for the earlier pre-ship frontend baseline.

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
- **PWA / Play Store assets**: `src/app/manifest.ts` (`id: "/"`, `start_url: "/?source=pwa"`, `scope: "/"`, `display: "standalone"`, `orientation: "any"`, 192/512 + maskable icons all present under `public/icons/`), `icon.png`, `apple-icon.png`, and `/.well-known/assetlinks.json` driven by `ANDROID_TWA_PACKAGE`/`ANDROID_TWA_SHA256` with dual aliases `ANDROID_TWA_PACKAGE_NAME`/`ANDROID_TWA_SHA256_FINGERPRINTS`.
- **Copy/design invariants**: banned copy (`hypo`, `hypothetical`, `Forms Lab`, `Examplify`) absent from student-facing code; no forbidden Sparkles/Wand icons; no QuAMTO/Bar-source misrepresentation.

### Launch & Google Play TWA Hardening Pass additions

- **Go-live preflight**: `scripts/preflight-go-live.ts` + `npm run preflight` (runs without env vars, reports `MISSING`/`WARN`/`SKIPPED` without printing secrets, exits 0).
- **Health & discovery routes**: `GET /api/health` (safe configured/missing summary, `Cache-Control: no-store`), `/robots.txt` (disallows `/api/`, `/auth/`, `/settings`, `/exam/`, `/review/`, `/sprint/`; references `/sitemap.xml`), and `/sitemap.xml`.
- **Security header**: `X-Frame-Options: SAMEORIGIN` added for all routes in `next.config.ts`.
- **Digital Asset Links**: `/.well-known/assetlinks.json` accepts canonical and alias TWA env var names.
- **Play Store billing guardrail**: `src/lib/platform/runtime.ts` detects TWA launches (`android-app://` referrer, `?source=twa`, `NEXT_PUBLIC_APP_CHANNEL=play_twa`, or sessionStorage flag), exposes `useIsPlayStoreApp()`, switches billing channel to `play_twa` to suppress PayMongo checkout in the installed Play Store app, and provides the Digital Goods API seam (`getDigitalGoodsService`). Covered by `src/lib/platform/runtime.test.ts` (14 tests), `src/components/billing/PlanPanel.test.tsx` (2 tests), and `tests/api/health-and-assetlinks.test.ts` (6 tests).

## 5. Exact QA Gate Results

All commands were run in the project root through `.agents/check.sh` (mirrored outside iCloud, sequentially on 25 Dec 2026).

### Launch & Google Play TWA Hardening Pass final gate results (Worker C)

| # | Command | Exit code | Verified result |
|---|---|---|---|
| 1 | `.agents/check.sh npm run preflight` | **0** | No env vars set: reported `MISSING` for all required vars, `WARN` for defaulted AI model vars, `SKIPPED` for live DB probe, `GO-LIVE READY: NO (10 missing items)`; zero crashes, zero secrets printed |
| 2 | `.agents/check.sh npx tsc --noEmit` | **0** | Zero TypeScript errors |
| 3 | `.agents/check.sh npm run lint` | **0** | `eslint . --max-warnings=0` — 0 errors, 0 warnings |
| 4 | `.agents/check.sh npx vitest run` | **0** | **42 test files passed, 371 tests passed** (0 failed, 0 skipped), including `src/lib/platform/runtime.test.ts` (14 tests), `src/components/billing/PlanPanel.test.tsx` (2 tests), and `tests/api/health-and-assetlinks.test.ts` (6 tests) |
| 5 | `.agents/check.sh npm run build` | **0** | Next.js 15.5.31 production build compiled successfully; **40 route entries** (18 static, 22 dynamic), 30 static pages generated; `/api/health`, `/.well-known/assetlinks.json`, `/robots.txt`, `/sitemap.xml`, and `/manifest.webmanifest` all present in the route manifest |
| 6 | `.agents/check.sh npx playwright test --workers=1` | **0** | **270/270 passed** across all 6 viewports × Light/Dark layout projects and the 3 journey projects |
| 7 | Manifest & Play Console audit | **0** | `src/app/manifest.ts` has `id`, `start_url`, `scope`, `display: "standalone"`, `orientation`, and all 4 icon paths exist under `public/icons/`; `/privacy`, `/terms`, and `/settings` (Delete account) exist and build cleanly |

### Prior final Cycle 3c re-check gates (pre-hardening baseline)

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
ANDROID_TWA_PACKAGE=<Play package id>                  # alias: ANDROID_TWA_PACKAGE_NAME
ANDROID_TWA_SHA256=<Play App Signing SHA-256 fingerprint(s), comma-separated>  # alias: ANDROID_TWA_SHA256_FINGERPRINTS
NEXT_PUBLIC_APP_CHANNEL=web|play_twa                    # optional; play_twa forces Play Store billing channel
NEXT_PUBLIC_SUPPORT_EMAIL=<reachable support email>
```

**Step 2 — Provision Supabase**: apply `supabase/migrations/002_production_schema.sql` (leave `001` untouched; `002` is additive/re-runnable-in-effect), then verify Auth redirect URLs (`/auth/callback`) and email templates in the Supabase dashboard.

**Step 3 — Seed the official corpus**: run `scripts/seed-bar-corpus.ts` (with the Supabase service role and Gemini embedding key configured) to seed the **588 SC Bar questions (2022–2026)** into `bar_questions` for vector search. The disk corpus remains the source of truth.

**Step 4 — Configure live PayMongo**: install the `sk_live_` secret key and register the webhook endpoint `/api/billing/paymongo/webhook`; copy the returned webhook secret into `PAYMONGO_WEBHOOK_SECRET`. Verify livemode matching by confirming a live event is applied and a test event is ignored.

**Step 5 — Deploy and package**: deploy to Vercel, verify `/.well-known/assetlinks.json` and `/manifest.webmanifest` resolve on the production domain with the configured TWA values, then wrap for Google Play via Bubblewrap/TWA and upload the Android App Bundle.

## 7. Launch & Google Play TWA Hardening Pass Runbook

### 7.1 Preflight before deploy

Run from the project root with production env loaded (or populate `.env.local` / Vercel env):

```bash
npm run preflight
```

Interpretation (exit 0 means the script ran; examine every line, do not rely on exit code alone):

- `[MISSING]` — required value absent; `GO-LIVE READY: NO (N missing items)`. Fix all missing items before launch.
- `[WARN]` — non-blocking issue (e.g. default model in use, `sk_test_` PayMongo key still configured, invalid SHA-256/email/https URL, or `< 588` `bar_questions` seeded).
- `[SKIPPED]` — live Supabase DB probe skipped because Supabase env is absent (demo mode) or `pg_class` is not exposed over PostgREST.
- `[PASS]` — configured/accessible. Confirm `GO-LIVE READY: YES` (with zero missing items) before enabling live billing.
- The script never prints secret values; it only reports configured/missing status.

### 7.2 Vercel environment variable checklist

Set in Vercel Project Settings → Environment Variables (Production), then redeploy:

```
NEXT_PUBLIC_SITE_URL=https://<domain>
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable key>        # alias: NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=<service role key>                  # alias: SUPABASE_SECRET_KEY
NEXT_PUBLIC_AUTH_GOOGLE=true|false
GEMINI_API_KEY=<server-only key>
GEMINI_MODEL=gemini-3.8-flash
GEMINI_EMBEDDING_MODEL=gemini-embedding-001
PAYMONGO_SECRET_KEY=<sk_live_...>
PAYMONGO_WEBHOOK_SECRET=<webhook secret>
ANDROID_TWA_PACKAGE=<Play package id>                         # alias: ANDROID_TWA_PACKAGE_NAME
ANDROID_TWA_SHA256=<comma-separated SHA-256 fingerprints>     # alias: ANDROID_TWA_SHA256_FINGERPRINTS
NEXT_PUBLIC_APP_CHANNEL=web|play_twa                          # optional; default web
NEXT_PUBLIC_SUPPORT_EMAIL=<reachable support email>
```

### 7.3 Post-deploy verification commands

```bash
curl -sS https://<domain>/.well-known/assetlinks.json
curl -sS https://<domain>/api/health
```

- `assetlinks.json` must return a JSON array with `relation: ["delegate_permission/common.handle_all_urls"]`, `target.namespace: "android_app"`, the expected `package_name`, and the Play App Signing SHA-256 fingerprint(s). An empty `[]` means `ANDROID_TWA_PACKAGE`/`ANDROID_TWA_SHA256` (or aliases) are not set on the deployment.
- `/api/health` must return HTTP 200 JSON with `ok: true`, `mode: "live"` (when Supabase is configured), all four `checks.env` entries `configured`, and must never include secret values.
- Also confirm `https://<domain>/robots.txt`, `https://<domain>/sitemap.xml`, and `https://<domain>/manifest.webmanifest` resolve (manifest must include `id`, `start_url`, `scope`, `display: "standalone"`, `orientation`, and reachable `/icons/*` paths).

### 7.4 Bubblewrap CLI / Play Store release checklist

1. Install Bubblewrap CLI: `npm i -g @bubblewrap/cli`.
2. Capture the **Play App Signing SHA-256 certificate fingerprint** from Google Play Console (Setup → App integrity → App signing key certificate). Put it in `ANDROID_TWA_SHA256` on Vercel (comma-separate if multiple), and add it to the Bubblewrap project when prompted.
3. Initialize the TWA project against the production manifest:

   ```bash
   bubblewrap init --manifest https://<domain>/manifest.webmanifest
   ```

4. Verify/edit generated `twa-manifest.json` (or `bubblewrap init` answers):
   - `packageId`: matches `ANDROID_TWA_PACKAGE` (e.g. `ph.jurisforge.app`).
   - **`targetSdkVersion`: `36`** — required for Android 16 / Google Play submissions in 2026.
   - `startUrl`: **`/?source=twa`** — this launch marker activates the Play Store billing suppression guardrail in `src/lib/platform/runtime.ts` (the web manifest keeps `/?source=pwa`).
   - `display`: `standalone`, `orientation`: `any`/`default` (match manifest), `themeColor`/`backgroundColor`: `#F5F5F7`.
   - Hosting: Digital Asset Links (`/.well-known/assetlinks.json`) served from the same domain with the Play App Signing SHA-256; include the upload key fingerprint too when testing local uploads.
   - Verify the generated manifest/icon assets and signing key (create/upload an Android App Bundle with Play App Signing enabled).
5. Build the release bundle:

   ```bash
   bubblewrap build
   ```

   This emits `app-release-bundle.aab` (plus `assetlinks.json` for verification). Upload the `.aab` to Google Play Console.

### 7.5 Google Play Console declarations

- **Data Safety form**: declare account creation/login, user content (essays, drafts, highlights), app activity/product interactions, and purchase history per the actual Supabase/PayMongo/Gemini data flows; mark data encrypted in transit; provide the privacy policy URL `https://<domain>/privacy`.
- **Account Deletion URL**: Google Play requires a web-accessible account deletion path. Provide **`https://<domain>/settings`** (in-app Delete account flow with `DELETE` confirmation; also referenced from **`https://<domain>/privacy`** as the account deletion/privacy URL).
- **Billing**: because the TWA suppresses PayMongo checkout inside the installed Play Store app (`play_twa` channel), confirm whether any Play-managed digital goods are offered before declaring in-app purchases; the Digital Goods API seam in `src/lib/platform/runtime.ts` is ready for a future Play Billing integration.
- **App content**: confirm target audience, ads declaration (none), and that official questions are labelled as unofficial/AI study material.

## 8. Cycle 4/5 (Opus 5.5 High lead)

Commit `6cfa8ae` (`fix: Cycle 4/5 live-mode, layout and student data-loss fixes`) on `ship/production-release`. Lead: Opus 5.5 High; workers: DeepSeek V4.1 Flash 1214 High via OpenCode.

### What changed

- **4A live verification**: added the live-mode signed-out Playwright spec (built with placeholder Supabase settings) covering sign-in redirects with return path, public pages, public metadata/manifest/icons and `/api/health`, 401 on private and mutating APIs, 403 on cross-origin mutating APIs, unsigned webhook refusal, and clean login/signup CSP and console. `/api/health`, `/robots.txt` and `/sitemap.xml` are public; one shared same-origin check guards middleware and API routes; `X-Frame-Options` is now `DENY`.
- **4B layout**: tablet touch-nav labels are centered in their tap targets; the auth-page demo notice stacks its action below the text at every width.
- **4C review and Cycle 5 fixes**: independent adversarial review (`docs/qa/C4-client-data-review.md`) filed C4-01..C4-10. All ten were fixed: legacy `plq-N` and `jurisforge:{id}` drafts migrate correctly for the single matching owner; old booklet records without `unsynced` are not erased; a local/signed-out tab checks `/api/me` before grading; server-deleted essays no longer return from the local cache or stay as OtherVersions in an open booklet; failed booklet saves are retried across open tabs; finishing a booklet keeps a newer scratchpad from another tab; stale `/api/me` replies are ignored; old demo booklet essays count in the weighted average. The session probe now runs once per load and skips auth pages.

### Final gates (Worker 5C, 25 Dec 2026, all through `.agents/check.sh`, run in order)

| # | Command | Exit | Verified result |
|---|---|---|---|
| 1 | `npx tsc --noEmit` | **0** | Zero TypeScript errors |
| 2 | `npm run lint` | **0** | `eslint . --max-warnings=0` — 0 errors, 0 warnings |
| 3 | `npx vitest run` | **0** | **49 test files passed, 410 tests passed** (0 failed, 0 skipped) |
| 4 | `rm -rf .next && npm run build` (demo, no env) | **0** | Next.js 15.5.31; 40 route entries (18 static, 22 dynamic); 30 static pages generated |
| 5 | `npx playwright test --workers=1` | **0** | **270/270 passed** across 12 layout projects (6 viewports × light/dark) and 3 journey projects; reuses the step 4 build (`next start`, no rebuild) |
| 6 | Live build + `npm run test:e2e:live` (`E2E_WORKERS=1`, placeholder Supabase env) | **0** | Build passed (30 static pages); **9/9 live signed-out tests passed** |
| 7 | `rm -rf .next && npm run build` (restore demo, no env) | **0** | Demo build restored, 30 static pages generated |
| 8 | Secret scan of demo `.next/static` | **0** | 0 hits for `SUPABASE_SERVICE_ROLE`, `PAYMONGO_SECRET`, `PAYMONGO_WEBHOOK`, `GEMINI_API_KEY` and `sk_live_`/`sk_test_` values; those names appear only in `.next/server/**`; no `"use client"` file imports `env.server` or reads those variables |
| 9 | Copy grep in `src` | **0** | No user-facing "Hypo", "Hypothetical", "Forms Lab", "Examplify" or "unlimited"; only `Math.hypot`, test assertions, and code comments matched |
| 10 | Scope check (`git status --short`, `git diff --stat`) | **0** | 29 files changed (20 modified, 9 new), all within the Cycle 4/5 expected set; `universal_multi_agent_orchestration_prompt.md` left untracked (owner's file) |

### Known limitations (plain words)

1. **Signed-out draft adopted by the next account**: a draft written while signed out is kept on the device and picked up by the next account that signs in. In live mode this is only reachable after a sign-in expires mid-essay.

## 9. Cycle 6 (Opus 5.5 High lead)

Commit `fix: atomic booklet draft saves with per-question revisions` on `ship/production-release`. Lead: Opus 5.5 High; workers: DeepSeek V4.1 Flash 1214 High via OpenCode.

### What changed

- **Server**: new `public.save_session_drafts` in `supabase/migrations/002_production_schema.sql` (row lock, per-question `rev` save count, `baseRev` conflicts); `src/lib/services/sessions.ts`, `src/lib/contracts/api.ts`, `src/lib/types/domain.ts` and `src/app/api/sessions/[id]/route.ts` updated.
- **Client**: `src/components/SprintExamRoom.tsx` and `src/components/exam/SprintDraftStorage.ts` send per-question `baseRev`, keep the other version on conflict and resend the student's text. Lead review caught that a save could omit `baseRev`; the client now always sends it.
- **Tests**: `tests/db/save-session-drafts.test.ts` (8), `tests/api/sessions-route.test.ts` (7), `tests/api/sessions.test.ts` (2), `tests/review/c6-booklet-revisions.test.tsx` (7).
- Two tabs or devices saving one booklet at once no longer erase each other's answers; a save from an out-of-date copy is reported as a conflict, the other text is kept as another version and the student's text is resent. The previous cross-device known limitation is removed.

### Final gates (Worker 6C, 25 Dec 2026, all through `.agents/check.sh`, run in order)

| # | Command | Exit | Verified result |
|---|---|---|---|
| 1 | `npx tsc --noEmit` | **0** | Zero TypeScript errors |
| 2 | `npm run lint` | **0** | `eslint . --max-warnings=0` — 0 errors, 0 warnings |
| 3 | `npx vitest run` | **0** | **52 test files passed, 432 tests passed** (0 failed, 0 skipped) |
| 4 | `rm -rf .next && npm run build` (demo, no env) | **0** | Next.js 15.5.31; 40 route entries (18 static, 22 dynamic); 30 static pages generated |
| 5 | `npx playwright test --workers=1` | **0** | **270/270 passed** across 12 layout projects (6 viewports × light/dark) and 3 journey projects; reuses the step 4 build (`next start`, no rebuild) |
| 6 | Live build + `npm run test:e2e:live` (`E2E_WORKERS=1`, placeholder Supabase env) | **0** | Build passed (30 static pages); **9/9 live signed-out tests passed** |
| 7 | `rm -rf .next && npm run build` (restore demo, no env) | **0** | Demo build restored, 30 static pages generated |
| 8 | Secret scan of demo `.next/static` | **0** | 0 hits for `SUPABASE_SERVICE_ROLE`, `PAYMONGO_SECRET`, `PAYMONGO_WEBHOOK`, `GEMINI_API_KEY` and `sk_live_`/`sk_test_` values |
| 9 | Migration re-apply | **0** | Covered by `tests/db/rls-and-schema.test.ts:137` (re-runs `002_production_schema.sql` after bootstrap); passed |
| 10 | Scope check (`git status --short`, `git diff --stat`) | **0** | 11 files changed (8 modified, 3 new), all within the Cycle 6 expected set; `universal_multi_agent_orchestration_prompt.md` left untracked (owner's file) |
