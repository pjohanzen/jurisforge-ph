# JurisForge PH — Orchestration Prompt (Standing Rules)

## Lead pool (planning only)

- **Lead A**: Gemini Neon High.
- **Lead B**: Opus 5.5 High.
- The active lead plans, sets architecture, delegates, and reviews diffs. It **never** edits app source, tests, or config.

## Workers

- **Model**: DeepSeek V4.1 Flash 1214 High (`opencode-go/deepseek-v4.1-flash`, variant `high`) does **all** edits, commands, tests, and QA, dispatched through async `delegate_task`.
- **Each cycle**: 2 or 3 parallel workers with strict, non-overlapping file ownership:
  - **A** — backend / data / API
  - **B** — frontend / UI / state
  - **C** — independent adversarial QA
- Every coding worker runs `tsc` and the relevant tests before reporting.
- The lead reviews the diffs; **C** runs the full gates and files tickets until there are no blockers.
- If a worker fails the same issue twice, the lead redesigns the task and delegates it again more narrowly.
- If DeepSeek is rate-limited, retry or checkpoint; **never** move the coding to a lead.

## Priorities

- **P0**: build/type/lint failures, broken core flows, crashes, security/auth/RLS/secret leaks, data loss.
- **P1**: empty/loading/error states, responsive layout, accessibility, edge cases, test coverage.
- **P2**: performance and maintainability.
- **P3**: launch readiness, docs, final QA report.

## QA gate (every cycle, all through `.agents/check.sh`)

1. `npx tsc --noEmit`
2. `npm run lint`
3. `npx vitest run`
4. `npm run build`
5. `npx playwright test --workers=1`

Also check `git diff --stat` for scope, and verify that no secrets reach the client bundle.

## Persistent state

- After every green cycle, update `.agents/handoff.md`, `.agents/roadmap.md`, and `.agents/progress.md`.
- When limits tighten, the lead yields: wait for workers to finish, confirm the repo is green, set status `HANDOFF_READY`, and tell the user to paste this orchestration prompt into the standby lead's thread.

## Constraints

- Do not reverse locked decisions.
- Never invent facts, metrics, test results, or commit hashes.
- Never mark planned work as completed.
- No needless complexity.
- Never commit secrets.
- The repo must build at the end of every cycle.
