# Invariants

Properties the code relies on without stating them. This is what a read of `src/` turned up, not a claim
that there are no others. "Proved" says how:

- **Z3**: `python verify/proofs.py`, over unbounded values, against a transcription of the source.
- **All cases**: a test runs the real code over every input of a finite domain.
- **Argument**: the proof below, with tests sampling it.
- **Sampled**: seeded random inputs only. Evidence, not proof.

## Hold

| # | Invariant | How |
|---|---|---|
| H1 | After the last answer, the screen shows what is stored | Argument; all orderings of ≤ 4 writes (`tests/patch.test.ts`) |
| H2 | A write's answer covers everything it changed | Argument; sampled |
| H3 | `sort_order` of the listed subjects is exactly 0…n−1 | Argument; sampled |
| H4 | No reference points at a deleted row | SQLite foreign keys; sampled |
| H5 | The ledger is ordered by id, and ids are not reused | `AUTOINCREMENT` |
| H6 | A stored result is absent, or `0 ≤ correct ≤ total` | Z3 |
| H7 | Block time: both sides ≥ 0, one is 0, their difference is block − elapsed | Z3 |
| H8 | Progress ratio is in [0, 1]; "extra lessons" appear exactly past the total | Z3 |
| H9 | Segment k is filled iff `100·current ≥ k·total`, for totals ≤ 500,000,000 | Z3; all cases to 3000 |
| H10 | A date survives the trip through the calendar (years 1900–2999) | All cases |
| H11 | A month grid is whole Monday–Sunday weeks with each day of the month once (1900–2999) | All cases |
| H12 | `mondayOf` is a Monday at most six days back (1900–2999) | All cases |
| H13 | "Finish block" visits every named subject in order and wraps | Argument; all cases to 8 |
| H14 | Period totals equal the sum of the daily columns | Argument; sampled |
| H15 | Every topic is in exactly one row of "By subject" | Argument; sampled |
| H16 | What a field accepts, the database accepts (hours, points, weight, counters) | Sampled |
| H17 | Catalog suggestions have distinct DOM ids | All cases |
| H18 | A subject with fewer than 30 answers is left out of the projected score, never counted as zero | Sampled |
| H19 | What is left to gain is never negative | Sampled |
| H21 | Each day of the log holds at least the minutes of that day's activities, and so does a subject's total | Argument: `logStudy` takes back only typed time, and a lower total is refused; `tests/repository.test.ts`. A hand-edited backup can break it |
| H20 | No element children inside a Recharts series: its store freezes them, and Preact writes on its elements | The browser tests fail on the script error |

### H2: answers are complete

A write changes the tables it names, plus those its foreign keys act on. From the schema:

| Deleting from | also changes | answered with |
|---|---|---|
| `subjects` | `subject_progress`, `study_log` and `activities` (cascade), `study_cursor`, `topics` and `mock_exam_results` (set null), `area_subjects` (cascade) | `subjects`, `progress`, `cursor`, `questions`, `studyLog`, `activities`, `mockExams`, `catalog` |
| `exam_areas` | `area_subjects` (cascade) | `catalog` |
| `modules` | `subjects.module_id` (set null) | `modules`, `subjects` |
| `topics` | `question_rounds` (cascade), `activities.topic_id` (set null), subtopics (`parent_topic_id`) | the removed id, `activities`, `catalog` |
| `mock_exams` | `mock_exam_results` (cascade) | `mockExams` |
| `activities` | nothing; deleting or editing one also moves its time in `subject_progress` and `study_log`, and what it recorded in `question_rounds` | `progress`, `studyLog`, `activities`, the topic (an edit: `questions`) |

Saving an activity with a topic may also date that topic's first study or record a review, so its answer includes the
topic. `activities.review_round` names that pass (one activity per pass). While the pass has a result, the activity's
questions are left out of the session results, so they count once.

No other write deletes, and there are no triggers. `editCatalog` answers with every slice its operations can change:
subjects and what hangs from them, and `catalog`. `resetDefaults` answers with everything. `restore` puts a
delete back under the same ids, and answers with the slices that delete could change. `importData` replaces
every table and answers with everything.

### H1: the screen converges

The worker runs one request at a time and answers in order. Let S(i) be what is stored after request i,
and p(i) its answer. By H2, patching S(i−1) with p(i) gives S(i). A refused write is rolled back, so
S(i) = S(i−1).

`createSync` queues answers and applies the queue, in order, when no other write is in flight.

- Each slice (or topic) in the queue ends at the value of the last patch naming it, which is its stored
  value: any later write to it would have a later patch in the same queue.
- An optimistic echo only touches slices its own answer names, so the queue overwrites it.
- A refused write's echo is in no answer. A reload is then sent, which is answered after every earlier
  write and replaces the whole state. Patches still queued from before it are followed in the queue by
  every later change to the same slice, so applying them again ends at the same values.

The last answer is either a successful write with nothing else in flight, which flushes the queue, or a
reload. Both leave the screen equal to S(n). ∎

### H3: `sort_order` stays contiguous

Listed subjects are those with `in_cycle` not NULL; the others have no position that is read. It holds with none
listed. Listing one takes the next position. Moving, deleting and leaving the list rewrite every listed position as
0…n−1 inside a transaction. ∎

### H13: advancing is a cycle

Let the named subjects be s(0…n−1) and `next = s(i)`. Advancing sets `stopped = s(i)` and
`next = s((i+1) mod n)`. Without edits in between, k advances stop at s((i+k−1) mod n), and k ↦ (i+k) mod n
is a bijection on any n consecutive steps. ∎

### H14, H15

`periodSummary` adds each pass whose date is in the range once; the daily columns partition the same range,
so both sum the same set. The number of days is the difference of the dates plus one, and 0 when reversed.
`bySubject` pushes each topic into exactly one list: its subject's, or the leftovers.

## Enforced since they were found

These did not hold at first. Each is now enforced, with a test in `tests/invariants.test.ts`,
`tests/patch.test.ts` or `e2e/`.

| # | Invariant | How it is kept |
|---|---|---|
| F1 | A day has at most 24 hours | Fields and stepper stop at 24; larger saved values are lowered on open |
| F2 | An error stays on screen after a write is lost | Cleared only by a new write made with nothing pending |
| F3 | A finished pass is not dated in the future | `checkRound` refuses it; a review saved without a date takes its scheduled date, or today if that is ahead |
| F4 | Reviews fall due in order | `checkRound` refuses a change that would break the order, naming both passes. `openDates` gives no date past an overdue review, so one skipped review counts once |
| F5 | The warning matches the minutes shown | It judges the rounded value |
| F6 | Footer: allocated − cycle = difference | The difference is taken between the rounded values |
| F7 | A field shows the value it holds | Values are kept to two decimals; longer saved ones are rounded on open |
| F8 | Subject names are unique, ignoring case, accents and spacing | Refused on add and rename |
| F9 | Suggestions have distinct DOM ids | `normalize` collapses spaces; all catalog names retyped with other spacing and punctuation |
| F14 | "Review today" means today | The filter holds no date; `useToday` renews it past midnight (`e2e/day.spec.ts`) |
| F15 | A failed upgrade does not look like lost data | It has its own notice, which says the data is still stored (`e2e/upgrade.spec.ts`) |

F3, F4 and F8 are kept on the way in. Topics and names saved before this can still break them: they are not
rewritten, can be corrected by hand, and editing them is not blocked by the problem they already had.
F3 and F4 are checked by the dialogs, not by the database.

## Do not hold

Each one marked "test" is an `it.fails` in `tests/invariants.test.ts`. They take absurd input or outside
tampering.

| # | Expected | Counterexample | What the student sees | Possible fix | Test |
|---|---|---|---|---|---|
| F10 | Suggested emphases are numbers | Points `1` followed by 308 zeros, weight 2 | "Calculate emphasis" fails to save | Cap points and weight | yes |
| F11 | Dates stay `YYYY-MM-DD` | Study date 31/12/9999 | Review dates like `+010000-01` | Cap the year | yes |
| F12 | A segment fills only when its share is done | Total 10¹², current one short of half | The 50% segment fills early | Cap totals | yes |
| F13 | Stored dates are real | Insert `2026-99-99` outside the UI | The ledger throws on render | Stricter `CHECK` | yes |
