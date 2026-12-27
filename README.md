# JurisForge PH

JurisForge PH is a timed essay simulator for the Philippine Bar Examination and law school recitations. It pairs a verified corpus of official Supreme Court Bar questions with ALAC rubric grading, subject-weighted analytics, and study tools built for Philippine law students and Bar reviewees.

![Next.js 15](https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)
![TypeScript 5](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS 3](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3FCF8E?style=flat-square&logo=supabase&logoColor=white)
![Vitest 2](https://img.shields.io/badge/Vitest-2-6E9F18?style=flat-square&logo=vitest&logoColor=white)
![Playwright 1.66](https://img.shields.io/badge/Playwright-1.66-2EAD33?style=flat-square&logo=playwright&logoColor=white)

## Key Features

- **Official Supreme Court Bar corpus.** 588 questions from 32 official SC Bar question papers (**2022–2026**) mapped to the six SPJI subjects and their official weights: Political & Public International Law 15%, Commercial & Taxation 20%, Civil Law & Land Titles 20%, Labor Law 10%, Criminal Law 10%, and Remedial Law, Legal & Judicial Ethics 25%, with a 75% passing GWA. Questions retain source links and SHA-256 provenance records, and sensitive-content handling is configurable (`note` or `hide`). See [VERIFICATION.md](data/bar-corpus/VERIFICATION.md) and [sources.json](data/bar-corpus/sources.json).
- **Timed Exam Room, Bar Sprints, and Mini Mocks.** A timed single-essay Exam Room, 3-Question Bar Sprints (subject-focused or mixed), and a 6-Subject Mini Mock Bar booklet with a weighted report card. Writing drafts auto-save locally and, when signed in, to the server with atomic revision-based conflict protection. Includes text highlighting, scratchpad notes, and responsive mobile/desktop writing layouts.
- **ALAC X-Ray essay grading.** Essays are graded on the four ALAC pillars — Categorical Answer, Legal Basis, Application, and Conclusion — using Gemini with citation-allowlist enforcement and provenance-claim cleanup. See [grade.ts](src/lib/ai/grade.ts) and [citation-guard.ts](src/lib/ai/citation-guard.ts).
- **Practice Lab.** Coverage-driven study packs with Doctrines & Recall (including blind Test Mode), active-recall Flashcards, and SC Bar-style practice essay questions. Available at `/practice-lab` and implemented in [PracticeLab.tsx](src/components/PracticeLab.tsx).
- **Study workspace.** Searchable Codal Library drawer, ALAC Diagnostics with weighted GWA analytics and pillar heatmaps, an interactive Codal Cat companion with Quick Recit, and a light/dark responsive interface tested from 344px to 1440px. See [CodalDrawer.tsx](src/components/CodalDrawer.tsx), [ProgressView.tsx](src/components/study/ProgressView.tsx), and [playwright.config.ts](playwright.config.ts).
- **Production and Android TWA readiness.** Supabase Auth, PostgreSQL with `pgvector`, and Row Level Security; one-time PayMongo passes on the web; a Google Play TWA detection and billing-suppression guardrail; `/.well-known/assetlinks.json`, `/manifest.webmanifest`, and `/api/health`; `npm run preflight`; `/privacy`, `/terms`, and self-service account deletion in `/settings`. See [002_production_schema.sql](supabase/migrations/002_production_schema.sql), [runtime.ts](src/lib/platform/runtime.ts), [assetlinks route](src/app/.well-known/assetlinks.json/route.ts), [manifest.ts](src/app/manifest.ts), [health route](src/app/api/health/route.ts), and [settings](src/app/settings/page.tsx).

## Tech Stack & Architecture

| Area | Implementation |
| --- | --- |
| Frontend | Next.js 15 App Router, React 19, TypeScript 5, Tailwind CSS 3, Lucide icons |
| State & Motion | Zustand 5, Framer Motion, `react-resizable-panels`, browser-persisted demo/offline state |
| Backend & Database | Next.js Route Handlers, Supabase Auth and PostgreSQL, `pgvector` (`vector(768)` HNSW index), Row Level Security, SQL RPCs, Zod 4 validation |
| AI & Retrieval | Google Gemini via `@google/genai`, vector plus lexical retrieval grounded in the Bar corpus and codals, citation allowlisting and provenance guards, AI budget/rate controls |
| Payments & Platform | PayMongo Hosted Checkout for one-time Pro passes and the Bar Season Pass, webhook-driven entitlement ledger, Play Store TWA channel detection, Web App Manifest and Asset Links, security headers in [next.config.ts](next.config.ts) |
| Testing & QA | Vitest 2, Testing Library, Playwright 1.66 with axe-core accessibility scans, PGlite + `pglite-pgvector` database tests, ESLint 9, `tsc --noEmit` |

## Getting Started

### Prerequisites

- Node.js 20+
- npm

### Quick Start (Local Demo Mode)

Local Demo Mode needs no external API keys or database. With `NEXT_PUBLIC_SUPABASE_URL` empty, the app runs without accounts and keeps your data in browser storage.

```bash
git clone https://github.com/pjohanzen/jurisforge-ph.git
cd jurisforge-ph
npm install
npm run dev
```

Open `http://localhost:3000`.

### Live Mode Configuration

Copy the environment template and fill in your own credentials:

```bash
cp .env.example .env.local
```

All variables below match [.env.example](.env.example). Never commit `.env.local` or real keys.

| Variable | Required / Optional | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Required (Live) | Public origin with no trailing slash. Used for auth redirects and PayMongo return URLs. |
| `NEXT_PUBLIC_SUPABASE_URL` | Required (Live) | Supabase project URL. Leaving it empty keeps the app in Local Demo Mode. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Required (Live) | Supabase publishable key. The legacy name `NEXT_PUBLIC_SUPABASE_ANON_KEY` also works. |
| `SUPABASE_SERVICE_ROLE_KEY` | Required (Live, server only) | Server-side Supabase key that bypasses RLS. The name `SUPABASE_SECRET_KEY` also works. |
| `NEXT_PUBLIC_AUTH_GOOGLE` | Optional | Set to `true` only after enabling the Google provider in Supabase Auth. Defaults to `false`. |
| `GEMINI_API_KEY` | Required (Live, server only) | Google AI Studio API key used for grading, question generation, study packs, and embeddings. |
| `GEMINI_MODEL` | Optional | Override for the Gemini chat model. Defaults to `gemini-3.8-flash`. |
| `GEMINI_EMBEDDING_MODEL` | Optional | Override for the embedding model. Defaults to `gemini-embedding-001`. |
| `PAYMONGO_SECRET_KEY` | Optional | Server-only PayMongo secret key. Use a test key until go-live. Leaving it empty hides the upgrade checkout. |
| `PAYMONGO_WEBHOOK_SECRET` | Optional | Server-only webhook secret returned once when the webhook is created. Required to enable checkout. |
| `ANDROID_TWA_PACKAGE` | Optional | Android package name served by `/.well-known/assetlinks.json`. Alias: `ANDROID_TWA_PACKAGE_NAME`. |
| `ANDROID_TWA_SHA256` | Optional | Comma-separated SHA-256 signing fingerprints from Play Console. Alias: `ANDROID_TWA_SHA256_FINGERPRINTS`. |
| `NEXT_PUBLIC_APP_CHANNEL` | Optional | App channel: `web` (default) or `play_twa`. The TWA channel suppresses web checkout. |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | Optional | Public support address shown on `/privacy`, `/terms`, and Settings. |
| `NEXT_PUBLIC_OPERATOR_LEGAL_NAME` | Optional (required before launch) | Operator legal name shown on `/terms`. |
| `NEXT_PUBLIC_OPERATOR_ADDRESS` | Optional (required before launch) | Registered Philippine notice address shown on `/terms`. |
| `NEXT_PUBLIC_LEGAL_REVIEWED` | Optional | Set to `true` only after counsel has reviewed `/privacy` and `/terms`. Defaults to `false`. |
| `NEXT_PUBLIC_SENSITIVE_QUESTIONS` | Optional | `note` (default) shows a content note on flagged questions; `hide` removes them from lists, search, and random picks. |
| `ALLOW_UNLICENSED_QUAMTO` | Optional (server only) | Set to `true` only for local testing of the QuAMTO licence gate. Never set in a deployed environment. Defaults to `false`. |

### Database Setup

1. Create a Supabase project (or a PostgreSQL instance with `pgvector`).
2. Apply [002_production_schema.sql](supabase/migrations/002_production_schema.sql) with your migration runner or the Supabase SQL editor. It creates the production tables, RPCs, grants, triggers, and Row Level Security policies, and is safe to re-run. [001_initial_schema.sql](supabase/migrations/001_initial_schema.sql) is the legacy initial schema and is left untouched; new deployments apply `002` only.
3. Seed the 588 official SC Bar questions into `bar_questions` (reads `.env.local`; requires `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`):

   ```bash
   npx tsx scripts/seed-bar-corpus.ts
   ```

   The script accepts `--dry-run` to validate corpus files without database writes and `--embed` to generate 768-dimensional `pgvector` embeddings with `GEMINI_API_KEY`.

4. Optional: if you hold a licensed QuAMTO copy, follow [data/bar-corpus/quamto/README.md](data/bar-corpus/quamto/README.md) and import with [import-quamto.ts](scripts/import-quamto.ts). No QuAMTO text is bundled.

### Go-Live Verification

Run the preflight check before deploying:

```bash
npm run preflight
```

It validates environment configuration, pricing, support and legal fields, the QuAMTO licence gate, and — when Supabase is configured — required tables, seed count, and RLS status. See [preflight-go-live.ts](scripts/preflight-go-live.ts).

## Project Structure

```text
.
├── src/
│   ├── app/                 # App Router pages, auth callbacks, legal pages, API routes
│   ├── components/          # Exam rooms, study workspace, billing, settings, mascot, UI
│   ├── data/                # Quick Recit question pool
│   ├── lib/                 # AI, billing, codals, corpus, platform, services, Supabase, syllabus
│   ├── test/                # Vitest setup
│   └── types/               # Domain and exam types
├── supabase/
│   └── migrations/
│       ├── 001_initial_schema.sql      # Legacy schema, left untouched
│       └── 002_production_schema.sql   # Production tables, RLS, grants, RPCs
├── scripts/
│   ├── seed-bar-corpus.ts              # Seed and embed the Bar corpus
│   ├── import-sc-bar-pdf.ts            # Import official SC Bar PDFs
│   ├── build-sc-bar-manifest.ts        # Build the corpus source manifest
│   ├── import-quamto.ts                # Licence-gated QuAMTO importer
│   ├── preflight-go-live.ts            # Go-live readiness checks
│   └── lib/                            # PDF, corpus, and licence helpers
├── data/
│   └── bar-corpus/
│       ├── sc-bar/                     # 588 official SC Bar questions (2022–2026)
│       ├── quamto/                     # Licence-gated importer directory (no bundled text)
│       ├── sources.json                # Source URLs and SHA-256 hashes
│       └── VERIFICATION.md             # Corpus provenance and verification notes
├── public/                             # App icons and Codal Cat mascot assets
├── tests/
│   ├── api/                            # Route, billing, and guard tests
│   ├── db/                             # PGlite schema, RLS, and RPC tests
│   ├── e2e/                            # Playwright layout, journey, and live smoke tests
│   └── review/                         # Client-side regression tests
├── .env.example
├── next.config.ts
├── package.json
├── playwright.config.ts
├── tailwind.config.ts
└── vitest.config.ts
```

## Scripts & Quality Checks

| Command | What it runs |
| --- | --- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Create the production build |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint with zero warnings allowed |
| `npm run typecheck` | Run TypeScript with `--noEmit` |
| `npm run test` | Run the Vitest unit and integration suite |
| `npm run test:e2e` | Run Playwright end-to-end tests in Demo Mode against a production build (run `npm run build` first) |
| `npm run test:e2e:live` | Run the signed-out Playwright live smoke test against a build configured with Supabase |
| `npm run preflight` | Run the go-live readiness check |

## Disclaimer & License

JurisForge PH is an independent educational study simulator. It is not affiliated with or endorsed by the Supreme Court of the Philippines, the Office of the Bar Chairperson, or the University of Santo Tomas.

Official Bar questionnaires carry no official Supreme Court answers. Answers, model outlines, and practice questions are study material, not official answers or legal advice. AI grading and feedback are unofficial study guidance and can contain mistakes; verify citations against the law and the decisions themselves. No QuAMTO text is bundled with this repository — QuAMTO material is supported only through the licence-gated importer in [import-quamto.ts](scripts/import-quamto.ts), documented in [data/bar-corpus/quamto/README.md](data/bar-corpus/quamto/README.md).

No license file is included in this repository. All rights reserved.
