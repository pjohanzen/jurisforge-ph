# D1: server review (pre-release)

Reviewer: D1 (independent). Date: 25 Dec 2026. Contract: `.agents/ship-plan.md`.
PROVEN = a test in `tests/review/d1-*.test.ts` shows it. TRACED = read end to end, not run.
The proof tests assert today's unsafe behaviour, so they fail once a finding is fixed: replace them with the opposite assertion.

**Result: 0 blockers, 3 high, 6 medium, 9 low. All 6 areas completed.** No live Supabase, PayMongo or Gemini call was made.

## High

### D1-01 Open redirect in sign-in (PROVEN)
- Where: `src/lib/supabase/safe-next.ts:27-31`; used at `src/lib/supabase/middleware.ts:109`, `src/app/auth/callback/route.ts:61`, `src/components/auth/LoginForm.tsx:26`, `SignupForm.tsx:29`.
- Steps: open `/login?next=/.//evil.example/login`. The checks run on the raw text, then `new URL()` removes the dot segment and the function returns `//evil.example/login`. `/x/..//evil…` and `/%2e//evil…` do the same.
- Consequence: a link on our own domain sends a signed-in student straight to another site, and a signed-out student there right after a real sign-in. A copied "wrong password, try again" page would collect passwords.
- Smallest fix: after parsing, return the fallback when `parsed.pathname` starts with `//`. Add the three inputs to `safe-next.test.ts`.

### D1-02 A free account can make unlimited AI calls (PROVEN)
- Where: `src/lib/services/metered.ts:27-33`, `src/lib/contracts/api.ts:110-124` and `:148-153`, `supabase/migrations/002_production_schema.sql` `refund_usage`.
- Steps: `POST /api/exam/grade` with a new `attemptId` each time and `"answer":"Yes.\u0000"`. Zod accepts it, Gemini grades it, Postgres refuses the character, the route returns 500, and the quota and the per-minute count are both given back. 30 requests made 30 AI calls with 0 used; a normal account stops at 6. A lone surrogate (`\ud800`) is also refused by Postgres. `coverage` on `/api/practice-lab/generate` has the same path (TRACED).
- Second path (TRACED): delete the linked session or parent essay while grading runs. The insert breaks its foreign key, returns 500 and refunds.
- Consequence: the owner's Gemini bill has no ceiling. An honest student who pastes such a character can never get that essay graded.
- Smallest fix: in `readJson`, remove `\u0000` and call `toWellFormed()` on every string before validation. In `insertEssay`, on error 23503 retry once with `parent_id` and `session_id` null. Also stop `refund_usage` lowering `window_count`, so failures stay rate limited.

### D1-03 An old essay comes back attached to a different problem (PROVEN)
- Where: `src/lib/services/library.ts:32-36`, `src/lib/ai/study-pack.ts:218`, `src/components/study/study-helpers.ts:222`.
- Steps: answer question 1 of study pack A, then question 1 of pack B. Both are stored with `question_id = "plq-1"`. `GET /api/me/library` returns two attempts but only the newest `plq-1` question.
- Consequence: after a reload or on another device, the essay on pack A is shown under pack B's facts and study answer. The student reviews the wrong problem. The correct snapshot is still in the database, so no text is lost.
- Smallest fix: make the id unique at the source, e.g. `plq-${packId}-${i + 1}` (fits the id rule), and in `getUserLibrary` give already stored `plq-N` snapshots a per-attempt id. Related browser half: earlier lead D-02, same draft key.

## Medium

### D1-04 Test-mode payments grant real Pro (PROVEN)
- Where: `src/app/api/billing/paymongo/webhook/route.ts:35-41`; `apply_checkout_payment` stores `p_livemode` and never checks it.
- Steps: deliver a correctly signed `livemode:false` event for a recorded checkout. SQL returns `applied` and the profile becomes Pro.
- When it matters: (a) the public site runs on `sk_test_` keys until go-live, as `.env.example` suggests. Anyone can pay with a PayMongo test card, and the pass (up to 270 days, stackable) survives go-live. (b) A test webhook secret is left in place. With a live key and a live webhook secret, an outsider cannot trigger it, because the signature would not match.
- Smallest fix: in the route, before the RPC, ignore and log the event when `event.livemode !== env.secretKey.startsWith("sk_live_")`. Do not open the public site with test keys, or reset test grants at go-live.

### D1-05 A payment that did not match is never credited, even when resent (PROVEN)
- Where: `apply_checkout_payment` in `002_production_schema.sql` (event inserted before the checks); webhook `route.ts:42-45`.
- Steps: event for an unrecorded checkout returns `unknown`; add the checkout row; resend the same event: `duplicate`. The same happens after `mismatch`. The route also answers 200, so PayMongo does not retry.
- Consequence: a student has paid and stays Free. The only trace is one log line, and resending from the PayMongo dashboard does nothing. Likely causes: a restored database, or an amount we read as 0 from an unexpected payload.
- Smallest fix: write the `billing_events` row only for `applied` and `already_paid` (check the checkout first, under its row lock), and return 500 for `unknown` so PayMongo retries. If staging shares the PayMongo account, `unknown` will also occur for its events, so keep the log line.

### D1-06 The citation guard misses common ways to write an invented authority (PROVEN)
- Where: `src/lib/ai/citation-guard.ts:25-30`, `:167-170`.
- Passes untouched: `G.R. No.: 999999`, `G.R. Number 999999`, `G.R. #999999`, `UDK-99999`, `OCA IPI No. 99-9999-RTJ`, `999 SCRA 999`, `999 Phil. 999`, `In re Dimaculangan`, `PEOPLE V. DIMACULANGAN`, `the Dimaculangan doctrine`. Ordinary forms are removed correctly.
- Consequence: if the model invents one in these forms, it reaches `cited_correctly`, the study answer, generated problems and flashcards with no warning, and a student may memorise it.
- Smallest fix: allow `:`, `#` and `Number` after the prefix, accept upper-case `V.`/`VS.`, treat `In re X`/`Matter of X` as case names, and remove `N SCRA N`, `N Phil. N`, `UDK-` and `OCA IPI` unless in the allowlist. "The X doctrine" cannot be caught by pattern; the on-screen "check citations" note must stay.

### D1-07 No limit on writes that skip the AI (PROVEN)
- Where: `src/app/api/exam/grade/route.ts:108-111`, `src/app/api/sessions/route.ts:11`, `exam_sessions.drafts` and `study_packs.progress` column grants in `002`.
- Steps: 50 blank answers carrying large highlights stored 50 rows of over 220 KB each with no quota or rate check. `POST /api/sessions` has no limit either (TRACED). A direct PostgREST update stored a 5 MB draft.
- Consequence: one free account can fill the database (about 2,300 requests for 500 MB). If the plan's storage limit is reached, saving stops for everyone.
- Smallest fix: a per-user burst limit on both routes, and CHECK constraints such as `pg_column_size(drafts) < 600000` and `pg_column_size(progress) < 50000`.

### D1-08 Deleting an essay leaves its text on the server (PROVEN)
- Where: `src/app/api/essays/[id]/route.ts:21`, `src/lib/services/essays.ts:289`; promise at `src/app/privacy/page.tsx`, "How long we keep it".
- Steps: grade an essay inside a sprint, delete it. The full answer stays in `exam_sessions.drafts` and is returned by `/api/me/library`. There is no route to delete a session or a generated problem.
- Consequence: the policy says "You can delete a single essay". The text remains until the whole account is deleted.
- Smallest fix: in `deleteEssay`, also blank that question's `answer`, `scratchpad` and `highlights` in the linked session, using the admin client because submitted sessions are read-only to the student. Add `DELETE /api/sessions/[id]`, or say in the policy that sessions stay until the account is deleted.

### D1-09 Essays older than the newest 500 disappear from the app (TRACED)
- Where: `src/lib/services/essays.ts:187` (`limit(500)`), `src/lib/services/sessions.ts:306` (200), `src/lib/store.ts:894` (server list replaces the local one).
- Steps: store 501 essays and reload. The oldest is not returned and is removed from the browser copy, with no message.
- Consequence: a Pro student at 60 a day reaches this in 9 days, a Free student at 6 a day in about 12 weeks. History and progress silently shrink. The rows remain in the database.
- Smallest fix: page through the results, or return `hasMore` and add "Load older". Do not only raise the limit: the full response may then exceed the host's response size limit (not measured).

## Low (9)
1. PROVEN. The guard trusts `suggestedAnswer` and `factPattern` sent by the client (`src/lib/ai/grade.ts:355-361`), so a fake case placed there comes back in `cited_correctly`. It breaks section 9 of the contract, but only affects the person who edits their own request. Fix: leave those fields out of `verified` when `isClientProvidedQuestion`.
2. PROVEN / TRACED. A student can set `remaining_seconds` to any value through PostgREST (PROVEN), or up to 6 hours through PATCH. A draft's `attemptId` may point to an essay on a different question, which raises the session report (`sessions.ts:343-346`, TRACED). Scores are private and essay scores cannot be edited, so this is self-cheating only. Fix: require `essay.questionId === question.id`; cap the clock at `total_time_seconds`.
3. TRACED. `stripProvenanceClaims` is not applied to grading output, so an AI study answer may claim a Bar year or QuAMTO (`grade.ts:375`).
4. TRACED. A refund in PayMongo does not withdraw Pro. A payment made after the account is deleted returns `applied` with nobody credited and no log.
5. TRACED. A manual Pro grant with no expiry becomes a 30-day pass if that user buys one.
6. TRACED. `/auth/signout` ignores a failed sign-out, for example when the token refresh fails, and leaves the session cookies on a shared computer.
7. TRACED. The demo limiter keys on the first `x-forwarded-for` value, which a caller can change, and its map can grow within one minute. Deployed demos make no AI calls, so only memory is at risk.
8. TRACED. `GET /api/questions/%00` returns 500 instead of 404, because the id is not validated.
9. TRACED. No `Strict-Transport-Security` header is set (some hosts add it), and the CSP has no `script-src`.

## Leads checked
| Lead | Verdict |
|---|---|
| D-03 livemode | Confirmed in SQL too: stored, never checked. D1-04 |
| Guard trusts client question text | Confirmed, self-inflicted only. Low 1 |
| Clock and drafts through PostgREST | Confirmed. Contract grants those columns. Low 2; the size problem is D1-07 |
| Unmatched event recorded as processed | Confirmed. D1-05 |

## What held up
- RLS and grants: every table has RLS. Other users' rows, own plan, quota, scores, billing tables and privileged functions are closed to students and anon. Definer functions pin `search_path` and only `service_role` may run them. Quota is taken under a row lock.
- Grading: retries with the same id do not regrade; another user's id gives 409; the server clamps scores and computes totals; AI failure returns an error and never a made-up grade.
- Billing: signature is checked before parsing, price comes from the server, one event applies once, only PHP payments marked paid are counted.
- Account deletion removes sessions, linked essays and profile, and keeps payment rows without the user id, as the policy says.
- Secrets: no client file reads `process.env` directly or a server key; server modules carry `server-only`; `.gitignore` covers env files; `.env.example` lists every variable the app reads. No real key was found in the working files or the 20 newest commits; older checkpoints were not scanned.

## Not verified
Hosted Supabase settings (email confirmation, allowed redirect URLs, auth rate limits), a real PayMongo webhook payload, real Gemini output, and a production build.
