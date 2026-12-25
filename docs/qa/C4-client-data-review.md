# C4: adversarial review of the client data-loss fixes

Reviewer: Worker 4C (independent). Scope: D2-01, D2-03, D2-04, D2-05, D2-09, D2-13 and the
scenarios in the Cycle 4 brief. No app code was edited. Tests are in `tests/review/c4-*.test.tsx`.

## Summary

The main two-tab fixes hold: conflicting single-essay and booklet answers are kept as an
OtherVersion with a visible notice and copy dialog; an idle tab picks up the newer text; the
over-limit answer is left out of the account request while the other answers save; a 413/500
failure retries; quota failures warn and recover; and the account marker refreshes a stale tab.
The D2-05 owner check blocks the old auth-resume handoff for another account, and a newly graded
booklet essay now counts in the weighted average.

Ten defects remain. The most serious are still data-loss or wrong-account paths: legacy Practice
Lab drafts are orphaned by the new question id, a booklet record without an `unsynced` list is
erased on open, a local/signed-out tab skips the `/api/me` check before grading, and a server-side
essay deletion is undone by local hydration. Four more affect deletion privacy, retry across tabs,
scratchpad notes at finish, and old demo averages. One low-severity stale-response race remains in
`SessionProvider`.

## Tickets

### C4-01 (High): Legacy Practice Lab `plq-N` drafts are orphaned by the pack-qualified id

Where: `src/components/study/study-helpers.ts:223` (question id becomes `${pack.id}-plq-N`);
`src/components/exam/draft-storage.ts:360` (`loadExamDraft` only looks up the new id).

Reproduction: a student has a saved legacy pack whose question id is `plq-1` and an unfinished
draft under `jurisforge-draft:student-a:plq-1`. After the D2-02 fix the same question opens as
`${pack.id}-plq-1`; the editor is blank and the old draft is never read or migrated. With two
packs both holding `plq-1` the old draft is ambiguous and must stay untouched (that case passes).

Red test: `tests/review/c4-exam.test.tsx > C4 legacy Practice Lab ids > RED: an unfinished plq-N
draft is not adopted under the new pack-qualified question id`.

Suggested fix: when `loadExamDraft` has no draft for a target id ending in `-plq-N`, check the
saved packs for legacy question id `plq-N`. If exactly one pack contains it, adopt the old
`plq-N` draft into the new key (saving the new key before removing the old one). If two or more
packs contain it, leave the old draft untouched.

### C4-02 (High): A booklet record without an `unsynced` list is erased when opened

Where: `src/components/exam/SprintDraftStorage.ts:69-71` defaults a missing `unsynced` field to
`[]`; `src/components/SprintExamRoom.tsx:214-219` then treats every stored draft as unconfirmed
and replaces it with the server copy; `SprintExamRoom.tsx:400-405` writes the empty result back.

Reproduction: localStorage holds a booklet record with `drafts` and `remainingSeconds` but no
`unsynced` field (an older/partial format that `readSprintDraft` accepts). Opening the booklet
shows an empty editor and the first persist overwrites the stored answer with the empty server
copy.

Red test: `tests/review/c4-sprint.test.tsx > C4 old booklet draft formats > RED: a pre-fix
booklet record without an unsynced list is erased when opened`.

Suggested fix: in `readSprintDraft`, when `parsed.unsynced` is not an array, treat every stored
draft with non-empty text as unsynced (or return a legacy flag) so `SprintExamRoom` prefers the
device copy and sends it to the account.

### C4-03 (High): A local/signed-out tab skips the account check and can grade under another account

Where: `src/components/session/account-check.ts:33` (`if (userId === null) return true`).

Reproduction: a tab is in local/signed-out state (`activeUserId === null`) with an essay in the
editor. Another tab signs in as student B, so `/api/me` now answers as B. Submitting in the old
tab calls `isStillSignedInAs(null)`, which returns true without asking the server; `api.grade`
is sent with B's cookies and the essay is graded and charged to B.

Red test: `tests/review/c4-exam.test.tsx > C4 account check before sending an essay > RED: a
local tab submits an essay even when the browser is now signed in as another account`.

Suggested fix: always call `api.me()` before sending. Allow when `me.mode === "demo"` or when
`me.user?.id === userId` (for `userId === null` in live mode, allow only if no user is signed
in; otherwise refuse and refresh). Update test mocks that rely on the old bypass.

### C4-04 (High): An essay deleted on the server comes back after reload

Where: `src/lib/store.ts:916-919` (`hydrateFromServer` keeps every local attempt whose id is not
in the server page).

Reproduction: student A grades an essay, then deletes it in another tab/device. On reload the
cached `jurisforge-study-v4:student-a` slice is read, then `/api/me/library` arrives without the
deleted attempt; the merge keeps the local copy, so History and the booklet still show the
deleted essay.

Red test: `tests/review/c4-store-session.test.tsx > C4 server deletion and the local study cache
> RED: an essay deleted on the server comes back after a reload because hydration keeps
local-only attempts`.

Suggested fix: only preserve local attempts created after the library request started (track
their ids/timestamps or a pending flag), and drop older local attempts that the server no longer
returns. Keep the D2-12 in-flight case passing.

### C4-05 (Medium): Deleting an essay keeps its text as an OtherVersion in an open booklet

Where: `src/components/SprintExamRoom.tsx:450` (`takeAccountCopy` calls `keepOtherVersion` for
any incoming copy that does not cover the local text).

Reproduction: a booklet is open with Q1 answered. The essay for Q1 is deleted in another tab,
and the server's session copy now has Q1 blank. The next account save response arrives; the open
booklet treats the blank copy as a conflict, saves the deleted answer in the OtherVersions key,
and shows "another version was kept" with the deleted essay text.

Red test: `tests/review/c4-sprint.test.tsx > C4 deleting an essay while its booklet is open >
RED: a server copy blanked by essay deletion is kept as an OtherVersion in the open booklet`.

Suggested fix: distinguish a server deletion (blank answer/scratchpad/highlights for a question
that had text) from a conflict; clear the local draft without calling `keepOtherVersion`, and
clear any matching OtherVersions for that question.

### C4-06 (Medium): A failed save in a closed tab is never retried by another open tab, which says Saved

Where: `src/components/SprintExamRoom.tsx:384-387` keeps stored `unsynced` ids out of
`unsyncedRef`; `SprintExamRoom.tsx:479` sends only `unsyncedRef`.

Reproduction: tab A types Q1 while offline; the account save fails and the device record keeps
Q1 in `unsynced`. Tab A closes. Tab B, already open, types Q2 and saves successfully. Tab B sends
only Q2; Q1 stays unsynced in localStorage, but tab B clears its remote-failed warning and shows
"Saved". If the device is later cleared or another device is used, Q1 is missing from the account.

Red test: `tests/review/c4-sprint.test.tsx > C4 failed account save across open tabs > RED: a
save that failed in a closed tab is never retried by another open tab, yet that tab says Saved`.

Suggested fix: in `sync`, merge stored `unsynced` ids into `unsyncedRef` (or have `saveRemote`
send the union of stored and local unsynced ids), and keep the "Not saved to your account yet"
state while any stored unsynced id remains.

### C4-07 (Medium): Finishing a booklet deletes a newer scratchpad saved by another tab

Where: `src/components/SprintExamRoom.tsx:718-720` compares only `answer` when deciding whether
another tab wrote newer text; `SprintExamRoom.tsx:722-723` then deletes the device record.

Reproduction: all answers are graded and the student clicks Finish booklet. While the close
request is in flight, another tab saves a newer scratchpad for Q1 (answer unchanged). The close
response returns; `newerElsewhere` is empty because only the answer was compared, so
`deleteSprintDraft` removes the record and the newer notes.

Red test: `tests/review/c4-sprint.test.tsx > C4 finishing a booklet while another tab changes
notes > RED: a newer scratchpad saved by another tab is deleted when the booklet finishes`.

Suggested fix: compare the full draft (`sameDraft` over answer, scratchpad, highlights, flagged)
and keep/merge the stored newer fields, adding those ids to `unsynced` when the record is kept.

### C4-08 (Low): A stale `/api/me` reply is applied after the account marker changed again

Where: `src/components/session/SessionProvider.tsx:80-83` calls `settle(...)` but ignores its
`changedMeanwhile` result and still calls `setMe(next)` / `setStatus("ready")`.

Reproduction: tab 1 is on student A. Another tab signs in as B, so tab 1 starts a background
`/api/me`. Before that reply arrives, another tab switches to C. The in-flight reply names B;
`settle` detects the marker changed and sets `changedMeanwhile`, but the stale B response is
still applied until the follow-up load returns C.

Red test: `tests/review/c4-store-session.test.tsx > C4 account switch in another tab > RED: a
stale /api/me reply is applied after the marker changed again`.

Suggested fix: make `settle` return whether the reply is still valid; skip `setMe`, `setError`
and `setStatus` when it is stale, and let the `finally` reload apply the current account.

### C4-09 (Medium): Old demo booklet essays are still missing from the weighted average

Where: `src/components/Dashboard.tsx:154`, `src/components/study/ProgressView.tsx:107` and
`src/components/mascot/CodalCatCompanion.tsx:256` pass only `customQuestions` to
`computeSpjiGwa`; `src/lib/store.ts:415` never looks inside `sprints`.

Reproduction: demo data saved before the D2-03 fix has a submitted booklet with its questions
and a graded attempt, but the question is not in `customQuestions`. Progress/Dashboard show no
covered weight and no average for that essay. Newly graded booklets count because
`rememberQuestion` now adds the question.

Red test: `tests/review/c4-average.test.tsx > C4 D2-03 booklet essays in the weighted average >
RED: a booklet essay saved before the fix is still left out of the weighted average`.

Suggested fix: include booklet questions (`sprints.flatMap((s) => s.questions ?? [])`) in the
extra questions passed to `computeSpjiGwa` at all three callers, or repair `customQuestions`
from saved booklets during hydration.

### C4-10 (Low): A legacy `jurisforge:{id}` draft is ignored for a signed-in student

Where: `src/components/exam/draft-storage.ts:428` runs the legacy-key migration only when
`userId === null`.

Reproduction: a student has an old draft under `jurisforge:civil-001` and is signed in as
student A. `loadExamDraft("student-a", "civil-001")` checks the user key, resume copy and local
key, but never the legacy key; the editor is blank. The same draft is migrated correctly for a
signed-out visitor.

Red test: `tests/review/c4-exam.test.tsx > C4 older single-essay draft formats > RED: a legacy
jurisforge:{id} draft is ignored for a signed-in student`.

Suggested fix: run the legacy-key migration for signed-in users too (migrate into the user key
or into the local key before the anonymous adoption step), removing the legacy key only after
the new key is saved.

## What held up

Passing tests in `tests/review/c4-*.test.tsx`:

- `c4-exam.test.tsx`: two tabs on one essay keep both answers and the OtherVersion dialog shows
  the displaced text; an idle tab receives the newer answer and can recover the old one; a
  signed-in tab refuses to send when `/api/me` returns another user; the same student's
  auth-resume draft is adopted and the session copy cleared; switching the store to another
  account remounts the room without A's text; a draft without `updatedAt`/`remainingSeconds`
  loads and saves; a legacy `jurisforge:` draft migrates for a signed-out visitor; full storage
  warns, keeps the editor text and saves the whole answer once space is free; two legacy packs
  holding `plq-1` do not give the ambiguous draft to either.
- `c4-sprint.test.tsx`: two tabs editing the same booklet question keep the other version and
  show it; an over-limit answer is omitted while Q2 saves and Q1 saves once shortened; a 413
  failure retries and clears the warning; at time zero a two-tab conflict keeps the other version
  and grades the surviving text; full storage warns, keeps text and saves after space is free.
- `c4-store-session.test.tsx`: an essay graded while the library download is in flight is kept;
  a storage marker change refreshes the account shown in the tab.
- `c4-average.test.tsx`: a newly graded booklet essay counts in the weighted average (Civil 20%,
  90.0).
- Existing `tests/review/d2-*.test.tsx` (52 tests) still pass: D2-01 idle tab, D2-02 id
  collisions, D2-03 new booklet essay, D2-04 idle tab and stale-question send, D2-05 resume
  owner, D2-06/07/08/09/10/11/12.

## What I could not verify

- No real browser, real Supabase, real network, or real multi-process localStorage timing. Two
  tabs are imitated inside one jsdom test; storage events are dispatched manually where needed.
  True simultaneous read-modify-write races between two browser processes were not reproduced.
- Cross-device edits to the same booklet question: `src/lib/services/sessions.ts` `mergeDrafts`
  replaces the whole question draft last-write-wins, and the API has no base-version/conflict
  token. Code inspection says two devices editing the same question can still overwrite each
  other silently; no red test was filed because fixing it needs an API contract change, not a
  client-only fix.
- An old auth-resume record without `ownerId` is rejected for everyone by `canAdoptResume`
  (`draft-storage.ts:345`). The primary device draft normally still exists, so I did not file it;
  it could matter only if the primary save had failed.
- Signed-out/anonymous local drafts are still adopted by the next signed-in account
  (`loadExamDraft` step 2). That is the documented D2-05 owner-null behavior, but it remains a
  privacy risk on a shared browser if a student writes while signed out.
- Real bfcache `pageshow` restore and real `QuotaExceededError` behavior were not exercised.

## Exact test run

`.agents/check.sh npx vitest run tests/review`:

```
Test Files  4 failed | 7 passed (11)
     Tests  10 failed | 69 passed (79)
```

All 10 failures are the RED tests above; all 69 passing tests (including the 52 existing
`tests/review/d2-*` tests) pass.
