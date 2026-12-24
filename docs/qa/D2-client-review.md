# D2: client review (pre-release)

Reviewer: D2 (independent). Branch `ship/production-release`. Contract: `.agents/ship-plan.md`.
Scope: the browser side only. D1 covers the server and SQL.
PROVEN means a test under `tests/review/d2-*.test.tsx` shows it. TRACED means read end to end, not run.
The proof tests pass on today's code. After a fix, that test must fail; flip the line marked `FIXED`.
Line numbers are from 25 Dec, about 02:25. The Lead is editing layout, so they can move.

| ID | Severity | Finding | Label |
| --- | --- | --- | --- |
| D2-01 | High | Two tabs on one essay: the idle tab erases the other's writing | PROVEN |
| D2-02 | High | Practice questions from different packs share one id (D-02) | PROVEN |
| D2-03 | High | Sprint and mock essays are missing from the weighted average | PROVEN |
| D2-04 | High | Two tabs or devices on one booklet overwrite each other | PROVEN |
| D2-05 | Medium | Expired sign-in hands an essay to the next account | PROVEN |
| D2-06 | Medium | AI outline shown as "Suggested answer" with no AI label | PROVEN |
| D2-07 | Medium | Criminal Procedure counted as Criminal Law | PROVEN |
| D2-08 | Medium | Sign-out leaves every essay on the device, and nothing says so | PROVEN in part |
| D2-09 | Medium | One answer over the limit stops the whole booklet saving to the account | PROVEN |
| D2-10 | Medium | "Examplify mode" is visible to students | PROVEN |
| D2-11 | Medium | Demo sprint report says PASSED for a structure check | PROVEN |
| D2-13 | Medium | An open tab keeps the old account after an account switch | TRACED |

No blockers found.

## High

### D2-01 Two tabs on one essay: the idle tab erases the other's writing. PROVEN
Where: `src/components/ExamRoom.tsx:230` (`persist`), `:258` (runs every 5 seconds of timer); `src/components/exam/draft-storage.ts:106` (`saveExamDraft` writes without comparing).
Steps:
1. Open `/exam/civil-001` in tab A. Type nothing. Leave it open.
2. Open the same question in tab B, write an answer, and close tab B.
3. Wait. Within seconds tab A's timer writes its own empty text over the draft. Hiding or closing tab A does the same.
The student loses the whole answer. Unfinished single essays are never sent to the account, so there is no other copy. The old tab also brings a draft back after the essay was submitted in the other tab.
Smallest fix, in `ExamRoom.persist`: remember the `updatedAt` this tab last read or wrote. If the stored value is different, another tab has written. Then:
- if this tab's text has not changed since it loaded, do not write; load the stored text instead
- if both changed, keep writing under a second key and show a notice, never replace silently
Timer ticks should save only the remaining time and only when this tab owns the draft.

### D2-02 Practice questions from different packs share one id (lead D-02). PROVEN
Where: `src/lib/ai/study-pack.ts:218` (`plq-1`, `plq-2` restart in every AI pack); `src/components/study/study-helpers.ts:224` (`id: question.id`); `src/components/PracticeLab.tsx:401` (`addCustomQuestion` replaces by id). Demo packs carry a timestamp and are not affected.
What happens once a student has two AI packs:
1. Start pack A question 1, leave it unfinished, then open pack B question 1. Pack A's answer appears under pack B's problem.
2. Press Submit. It is graded against pack B's facts and uses one of the day's essays.
3. An essay already graded for pack A now shows pack B's facts in Review and History. "Re-grade rewrite" sends pack B's problem (`ReviewView.tsx`, `handleRegrade`).
4. The essay moves to pack B's subject in the weighted average. The test shows it leaving Civil (20%) for Criminal (10%).
5. After a reload in live mode the account copy comes first (`src/lib/store.ts:877`), and the server keeps one problem per id (`src/lib/services/library.ts:32`). Pack B question 1 then opens pack A's problem.
Smallest fix:
- `study-pack.ts:218`: ``id: `plq-${packId}-${i + 1}` ``. `packId` is already in scope. The result is 42 characters, inside both limits (100 for questions, 80 for progress).
- For packs already saved, in `buildPracticeLabExamQuestion`: if the id matches `/^plq-\d+$/`, use `${pack.id}-${question.id}` as the exam id. Leave `completedQuestionIds` on the pack's own id, so progress is kept.
- Do not delete old `plq-N` drafts. Adopt one only when exactly one saved pack contains that id; with two or more, nobody can tell whose it is.
- Essays already graded under `plq-N` keep their text and score. To show the right facts, take the question from each essay's own server snapshot rather than from the shared id.
`doc-1` and `fc-1` repeat too, but their progress is stored per pack, so nothing breaks.

### D2-03 Sprint and mock essays are missing from the weighted average. PROVEN
Where: `src/components/exam/ExamQuestionSource.ts:112` (`rememberQuestion`), `src/lib/store.ts:400` (`computeSpjiGwa`); used by `Dashboard.tsx:154`, `ProgressView.tsx:107`, `CodalCatCompanion.tsx:247`.
Why: `rememberQuestion` skips a question the booklet already holds. The average looks only in the saved and bundled questions, never in booklets, so it cannot find the subject and ignores the essay.
Steps: finish a Mini Mock with official Bar questions as a new student, then open the Dashboard. It shows "—" and 0% of the Bar weight covered after six graded essays. A student with other essays sees an average that silently leaves these out. In live mode it corrects itself after a full reload. In demo mode it never does.
Smallest fix: `rememberQuestion` should skip only questions already in `customQuestions` or the bundled bank. To repair demo data already saved, also pass the booklets' questions to `computeSpjiGwa`.

### D2-04 Two tabs or devices on one booklet overwrite each other. PROVEN
Where: `src/components/SprintExamRoom.tsx:257` (`persist`), `:290` (`drafts: forServer(sent)`), `:377` (every 5 seconds); `src/components/exam/SprintDraftStorage.ts:60`.
There are two separate losses:
- On one device: an idle older tab writes its whole booklet, and an empty "unsynced" list, over the other tab's writing. In demo mode that writing is gone. In live mode the loss is whatever had not reached the account: up to about 10 seconds online, everything written while offline.
- Across devices: every account save sends all the answers, not only the changed ones. Leave a booklet open on a laptop, answer questions 1 to 3 on a phone, then type one word in question 4 on the laptop. The laptop sends its old, empty answers 1 to 3 and the account copy is replaced.
Smallest fix: send only the changed ids. The server already merges by question (`src/lib/services/sessions.ts:358`). In `persist`, read the stored record first and replace only the questions this tab edited, keeping other tabs' unsynced ids.

## Medium

### D2-05 Expired sign-in hands an essay to the next account. PROVEN
Where: `src/components/exam/draft-storage.ts:134` and `:162`; `ExamRoom.tsx:764`.
Steps: student A's session expires, A submits, gets the sign-in notice and presses Sign in. The essay is put in the tab's storage under the question id only. If student B signs in there, they are sent straight to that question. A's essay opens as B's own draft and is saved under B's account key.
A's own device copy is still there, so A loses nothing. This is a privacy failure on a shared computer.
Smallest fix: store A's user id in the record. Adopt it only when the signed-in user matches, or when the id was null.

### D2-06 AI outline shown as "Suggested answer" with no AI label. PROVEN
Where: `src/components/ReviewView.tsx:307-318` and `:681`.
The label "AI study answer. Not an official Supreme Court answer." appears only when the text came from the grader. For Practice Lab and AI-generated problems the text comes from the question, so the tab reads "Suggested answer" with no warning. Practice Lab labels the same text "AI study outline (not an official Court answer)".
"Suggested answers" is the name Bar reviewers use for published ones, so a student can take it as authoritative.
Smallest fix: `isAiModel = Boolean(modelAnswer) && (question?.isGenerated || !question?.suggestedAnswer)`. For the bundled originals add "Study answer written for this practice problem. Not an official Supreme Court answer."

### D2-07 Criminal Procedure counted as Criminal Law. PROVEN
Where: `src/lib/ai/study-pack-local.ts:53` (sets the pack's subject, live and demo); `src/components/study/practice-lab-data.ts:69` (sample coverage chips).
Practice Lab offers Criminal Procedure under Remedial Law and Legal Ethics. The matcher sees "crim" first and files it under Criminal Law. Its essays count at 10% instead of 25%, under the wrong subject on Dashboard and Progress.
Typed subjects also go wrong because "ip" matches inside words: "Partnership and Agency" and "Citizenship" both become Commercial and Tax.
Smallest fix: test for `crim.*proc` before the criminal rule, and match `ip`, `pil` and `sec` as whole words. Better: look the subject up in `LAW_SUBJECT_GROUPS` first and guess only for typed ones.

### D2-08 Sign-out leaves every essay on the device, and nothing says so. PROVEN in part
Where: `src/components/shell/AccountMenu.tsx:100`, `src/components/settings/SettingsView.tsx:168`, `src/app/auth/signout/route.ts`, `src/lib/store.ts:860`; `src/app/privacy/page.tsx:73`.
Sign-out clears cookies only. `jurisforge-study-v4:{user}` (every essay and score) and `jurisforge-draft:{user}:*` stay readable in the browser. No screen shows them to the next account, but anyone using the browser can read them with developer tools. The privacy page mentions a copy on the device, not that it stays after sign-out.
The test proves that moving the store to signed-out leaves the essays. That the sign-out route does nothing else is traced.
Smallest fix: on sign-out, remove `jurisforge-study-v4:{user}`, which the account can restore. Do NOT wipe drafts silently: an unfinished single essay exists only here. Keep the drafts and say so on the privacy page, or ask "Remove unfinished drafts from this device?" when there are any.

### D2-09 One answer over the limit stops the whole booklet saving to the account. PROVEN
Where: `src/components/SprintExamRoom.tsx:290`; limit in `src/lib/contracts/api.ts:20` and `:206`.
Past 12,000 characters in one answer, the server must refuse the whole request, so no later change to any question reaches the account. The only sign is the small "Not saved to your account yet" label. The device copy is safe, so the loss needs a second device or cleared storage.
Smallest fix: the D2-04 fix, and leave out any answer over the limit. Name the question that is too long.

### D2-10 "Examplify mode" is visible to students. PROVEN
Where: `src/components/ExamRoom.tsx:1306`. The contract bans this name.
Smallest fix: "Spellcheck off", as the sprint room says. The other uses in the code are comments.

### D2-11 Demo sprint report says PASSED for a structure check. PROVEN
Where: `src/components/SprintReviewView.tsx:168`, `:176`, `:285`.
A booklet scored only by the local structure check shows the green "PASSED (≥ 75%)" badge, and the cat says "You passed this booklet". The single-essay review hides its pass mark in the same case. A caution notice sits above, but the two contradict each other.
Smallest fix: `isPassing` must be false when any score has source `local_check`, and the badge should read "Structure check".

### D2-13 An open tab keeps the old account after an account switch. TRACED
Where: `src/components/session/SessionProvider.tsx` (`/api/me` is read once, on load). No code listens for another tab signing out or for the page returning from the browser's back cache.
Steps: student A leaves an essay open in tab 1. In tab 2, A signs out and B signs in. Tab 1 still shows A's name and work. Submitting there uses B's cookies, so A's essay is graded, charged to B's daily limit, and saved in B's history.
Smallest fix: call `refresh()` when the page becomes visible and on `pageshow` with `persisted`. `StudyDataSync` already switches the store when the user id changes.
Not checked: whether the browser really restores a signed-out page with Back. That needs a real browser.

## Low (21)

1. D2-12, PROVEN: `store.ts:877` replaces essays and booklets when the account download arrives, so one graded during the download vanishes from the lists until a reload. It is safe on the server.
2. Demo mode, two tabs: each writes the whole record, so the last tab wins and a graded essay from the other is lost.
3. `CodalCatCompanion.tsx:259-274`: a student with no graded essays who opens the cat reads "You're 75.0% away from the 75% Bar line" and a "weakest" ALAC pillar, while the page shows "—". It also counts local checks that the page leaves out.
4. `services/sessions.ts:346`: an answer changed after grading can keep its old score in the report, though the finish dialog (`SprintSubmission.tsx:206`) says it is left out.
5. `ExamRoom.tsx:305`, `SprintExamRoom.tsx:410`: the clock stops while the submit dialog is open or the tab is closed. The label says "Strict SC Bar unified booklet countdown" (`SprintExamRoom.tsx:950`).
6. The timer follows the computer's clock. Changing it changes the time left; no writing is lost.
7. `ReviewView.tsx:428`, `SprintReviewView.tsx:314`: dates use the device's time zone, not Philippine time.
8. `SettingsView.tsx:231`, `HistoryView.tsx:131`, `SubjectsView.tsx:236`: "Name saved", "Essay deleted." and "Exam timer set" show before the server agrees. A second message follows if it fails.
9. `store.ts:805`: a failed profile save restores the older copy and can undo a later change. Pack progress does the same.
10. `Dashboard.tsx:592`: "high-weight SPJI essays", but the sprint's subjects are picked at random.
11. `CommandPalette.tsx:167`: Mini Mock skips the daily-limit warning shown everywhere else.
12. `CommandPalette.tsx:159`: starting a session does not close the search box. It is hidden in the exam and can reappear afterwards.
13. `ExamStatus.tsx:68`: "Sign in" does not bring the student back to the question.
14. Copy rule: em dashes in `AlacMascotCoach.tsx:37,45,347` and `CodalCatCompanion.tsx:41,685`; exclamation marks in `CodalCatCompanion.tsx:39,40,45,47`.
15. `CodalDrawer.tsx`: saved codals are shared by every account on the device.
16. `clearLocalData` (`store.ts:916`) leaves saved codals, the old Practice Lab record and the sign-in copies from D2-05.
17. Old Practice Lab packs are imported into whichever account opens Practice Lab first, then dropped by the next account download.
18. Flagged questions stay on one device and are not saved to the account.
19. A practice question is marked complete in progress when it is opened, not answered.
20. "Finish without grading" is offered only when at least one answer was graded.
21. History stops at 500 essays and 200 sessions, without saying so.

## Checked, no finding

- Text is saved on every keystroke, and again on hiding, closing or leaving the page.
- Double submit: one request at a time, and retries reuse the same attempt id.
- Time running out opens the submit dialog and locks nothing. The draft is removed only after a real grade.
- Full or blocked storage shows a warning to copy the answer.
- Bar weights are 15, 20, 20, 10, 10 and 25. Sprint report maths, streaks and today's count (Philippine time) are right.
- Live averages leave out local checks. Sample data is offered only in demo mode.
- No visible "hypo", "Forms Lab", past-Bar claim on a practice problem, unlimited use, or sparkle or wand icon.
- Loading, empty, error with retry, missing question, expired sign-in and rate-limit states exist on the screens in scope.
- Onboarding, sign-in, sign-up, password reset, settings and upgrade: nothing beyond the entries above.

## Not verified

- Nothing was run in a real browser or against a live Supabase project; the brief ruled both out.
- Two-tab tests imitate the second tab inside one test page. They share storage as real tabs do, but not browser timer slowing.
