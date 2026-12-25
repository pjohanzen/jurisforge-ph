# State at 16:05 PST, 24 Dec 2026 (read after your brief; this file wins where they differ)

The first builders (Gemini) ran out of quota mid-task. You are taking over. Some files in your area
are finished, some are untouched. Never restart finished work.

**Done, reviewed by the Lead, do not edit** (report a problem instead): everything in `src/lib/**`
(store, study-stats, sample-data, api client, contracts, ai, services, corpus, billing, http, supabase),
`src/app/api/**`, `src/middleware.ts`, `supabase/**`, `src/components/{ui,session,billing,onboarding,auth,shell,mascot}/**`,
`src/components/AppShell.tsx`, `src/components/QuestionGeneratorModal.tsx`, `src/components/exam/{draft-storage,exam-helpers}.ts`,
`src/components/study/{SessionLauncher.tsx,study-helpers.ts}`. The Lead is writing settings, upgrade,
legal pages, manifest, icons and layout right now.

**Available for you to use**
- `useSession()` from `components/session/SessionProvider`: `{status, me, isDemo, isPro, error, refresh, setUsage}`.
- `useUpgrade().openUpgrade(error)` from `components/billing/UpgradeProvider`.
- `useAppFeedback()` from `components/AppShell`: `{notify, openSearch, openGenerator}`.
- `useSessionLauncher()` and `MiniMockQuotaDialog` from `components/study/SessionLauncher`.
- `AccountUnavailableNotice` from `components/session/AccountUnavailableNotice`: shown by `StudyHeader`
  when `/api/me` fails. Screens without `StudyHeader` (exam, sprint) must render it themselves.
- Store: `useStudyStore` in `src/lib/store.ts`. `hasHydrated` is false until the account is known, so
  show skeletons while it is false. `getQuestion()` and `resolveQuestion()` can return undefined.
- 588 official SC Bar questions, 2022 to 2026, are served by `api.questions()` / `api.question(id)`.
  They work today in demo mode (no keys needed). They have `suggestedAnswer` undefined, and
  `questionPrompt` may be "" when the paper has no separate call: never render an empty block for it.

**Working rules on this machine**
- The Mac has 8 GB of memory and froze twice today. EVERY typecheck, lint and test run must go through the
  lock, which runs one at a time across all agents: `.agents/heavy.sh npx tsc --noEmit`,
  `.agents/heavy.sh npx eslint <files>`, `.agents/heavy.sh npx vitest run <your test file>`. Give these a
  10 minute timeout, because they may wait for their turn. Run them when a file is finished, not after each edit.
  Never run the whole test suite, `next build` or `next dev`. Stop nothing you did not start.
- Vitest: write tests beside the source. `vi.mock("@/lib/api/client")` is the seam for network calls.
- Use they/them for people. Never put a person's name or email in a request header or URL.
