# Roadmap

In order. Items come from gaps noted in pull requests, `INVARIANTS.md` and a review of the app in December 2026.

## Now

- [x] **Offline support.** A service worker keeps a copy of the app, see `docs/ARCHITECTURE.md`.

## Next

- [ ] **Maintenance from a partial syllabus** (post-notice): a subject with no lesson total counts as finished once every
  topic in `Question Tracker` is covered, even when only the studied topics were ever added. It then gets a short slot
  and 0% theory. Decide what else has to show that the subject is finished (`src/domain/sprint.ts`).
- [ ] **Check the post-notice screens** on a phone and in Portuguese; only English at desktop width was looked at.
- [ ] **Performance refactor:** batches 3 and 6 of `REFACTOR_PLAN.md` are pending.
- [x] **"Review today" after midnight** (F14): the filter keeps the day it was chosen on.
- [x] **A failed database upgrade** (F15) should say so, not open an empty app.
- [x] **First run:** until a number of subjects is typed, "Your cycle" uses the number registered.
- [x] **Step labels:** "Step" numbers only the study cycle sequence; the progress cards say "Progress".
- [x] **Phones:** "Your cycle" stays below the steps, with a "See your cycle" button above them.
- [ ] **Other browsers:** check Safari, Firefox and real phones.

## Later, needs a decision

- [ ] **Review reminders.** Notifications while the app is closed need a push server.
- [ ] **Sync between devices.** Needs a server and accounts; today `Export backup` is the only way to move data.

## Not planned

- The dense visual restyle (issue #15).

`INVARIANTS.md` lists the other edge cases that do not hold (F10–F13).
