# Performance refactor plan

Applies the `vercel-react-best-practices` skill in small batches. Each batch runs in its own session, to stay under 180K tokens of context.

## Rules for every batch

1. Start a fresh session (or `/clear`). Read this file and only the files of one batch.
2. Open only the rule files the batch needs. Do not read `REFERENCE.md`.
3. Change code only where a rule fixes a real cost. No change is a valid result for a file.
4. Keep behavior the same. Run `npm test`, `npm run build` and `npm run test:e2e`.
5. Commit the batch, then record its result in the table below.

## Preact limits

- `server-*` rules and Next.js APIs do not apply: the app is client-side only.
- `preact/compat` stubs `startTransition`, `useTransition` and `useDeferredValue`, so those rules gain nothing.
- `<Activity>` is not available (`rendering-activity`).
- There is no SWR or remote API; data comes from SQLite in a worker.

## Baseline

- `npm test`: 183 passed, 4 expected failures.
- Main chunk: 263.69 kB (91.12 kB gzip). Chart chunk: 333.93 kB (99.56 kB gzip).
- `npm run test:e2e`: not run before batch 1; all 77 tests pass after it.

## Batches

| # | Batch | Rules | Source | Result |
|---|---|---|---|---|
| 1 | App shell, loading and global events | `bundle-*, async-*, client-*, advanced-*` | 126 kB | done, see below |
| 2 | Domain logic and database | `js-*, async-parallel, async-defer-await` | 166 kB | done, see below |
| 3 | Cycle planning screen | `rerender-*, rendering-*` | 147 kB | no change, see below |
| 4 | Questions, activities and settings | `rerender-*, rendering-*, bundle-conditional` | 137 kB | done, see below |
| 5 | Statistics and progress | `rerender-*, rendering-*, js-*, bundle-* (chart chunk)` | 136 kB | done, see below |
| 6 | Shared UI pieces | `rendering-hoist-jsx, rerender-no-inline-components, rerender-memo-*` | 54 kB | no change, see below |

### 1. App shell, loading and global events

Result:

- Fixed: the Statistics, Mock exams, Year view and Tracking code was only requested after `ExecutionViews` had loaded and rendered, and link hover and the idle warm-up missed it. These parts now live in `views.tsx` and load alongside it (`async-*`, `bundle-preload`). The idle warm-up now includes the chart chunk.
- Main chunk: 264.56 kB (91.47 kB gzip), 0.87 kB more.
- Left as is: lazy loading for the finish-session dialog, shortcuts panel and hints (a few kB); versioned `localStorage` keys (renaming them would lose stored choices).
- Seen, outside these rules: `TimerBar` renders four times a second while a session runs. It fits the `rerender-*` rules, and no later batch lists it.

- `src/app.tsx`
- `src/chunkReload.ts`
- `src/components/ExecutionViews.tsx`
- `src/components/Keyboard.tsx`
- `src/components/Keys.tsx`
- `src/components/MainNav.tsx`
- `src/components/ShortcutsHelp.tsx`
- `src/components/TimerBar.tsx`
- `src/components/Toaster.tsx`
- `src/components/TopBar.tsx`
- `src/i18n/common.ts`
- `src/i18n/locale.ts`
- `src/keys/dom.ts`
- `src/keys/hints.ts`
- `src/keys/keymap.ts`
- `src/keys/row.ts`
- `src/lazy.tsx`
- `src/main.tsx`
- `src/offline.ts`
- `src/state/alarm.ts`
- `src/state/alarm.worker.ts`
- `src/state/catalog.ts`
- `src/state/confirm.ts`
- `src/state/settings.ts`
- `src/state/sync.ts`
- `src/state/target.ts`
- `src/state/theme.ts`
- `src/state/timer.ts`
- `src/state/toast.ts`
- `src/state/useFlip.ts`
- `src/state/useMediaQuery.ts`
- `src/state/useStudyCycle.ts`
- `src/state/useThumb.ts`
- `src/state/useToday.ts`
- `src/state/useView.ts`
- `src/sw.js`
- `src/views.tsx`

### 2. Domain logic and database

Result:

- Fixed: saving an activity with a topic read the whole question ledger to check that topic, and editing or deleting one read the whole history to find it. Each now asks for that row alone. With 1,000 topics and 2,000 activities under Node, median of 15: add with a topic 40.6 → 20.0 ms, edit 45.9 → 18.8 ms, delete and undo 65.3 → 40.6 ms.
- Fixed: the calendar title built a new `Intl.DateTimeFormat` on every call (`js-cache-function-results`). Not timed.
- Main chunk: 214.32 kB (75.03 kB gzip), 0.04 kB more than before this batch.
- Left as is: scans over small lists (mock exam results per exam, session results per subject, catalog search); full reads when deleting a subject or topic, which is rare. Nothing for `async-*`: queries are synchronous and the worker runs one request at a time.

- `src/backup.ts`
- `src/db/client.ts`
- `src/db/db.worker.ts`
- `src/db/patch.ts`
- `src/db/repository.ts`
- `src/db/types.ts`
- `src/domain/activity.ts`
- `src/domain/analytics.ts`
- `src/domain/annual.ts`
- `src/domain/calc.ts`
- `src/domain/calendar.ts`
- `src/domain/catalog.ts`
- `src/domain/circle.ts`
- `src/domain/date.ts`
- `src/domain/format.ts`
- `src/domain/mock.ts`
- `src/domain/parse.ts`
- `src/domain/practice.ts`
- `src/domain/progress.ts`
- `src/domain/questions.ts`
- `src/domain/relevance.ts`
- `src/domain/stats.ts`
- `src/domain/subjectColor.ts`
- `src/domain/topics.ts`
- `src/domain/tracking.ts`

### 3. Cycle planning screen

Result:

- No change. Switching a study day on or off on the planning page, headless Chromium, median of 15 from click to the next frame: 25 ms with 12 subjects, 49 ms with 30, no long task. Most of the style work is the rolling digits, which is the animation itself.
- Left as is: memoized cycle and manager rows (they would need stable callbacks all the way from `app.tsx`). Not timed: editing in the subject manager, and `AvailabilityMonth` rebuilding the month grid for each of its 42 dates, which is outside these rules.
- `CycleTree`, `StudentProfileCard` and `SubjectEditorList`, once in this list, no longer exist.

- `src/components/ActivityCalendar.tsx`
- `src/components/AvailabilityCalendar.tsx`
- `src/components/AvailabilityMonth.tsx`
- `src/components/AvailabilityPanel.tsx`
- `src/components/CycleSummaryCard.tsx`
- `src/components/GeneratedCyclePanel.tsx`
- `src/components/HourControls.tsx`
- `src/components/ResumeCursorBar.tsx`
- `src/components/RoundCell.tsx`
- `src/components/RoundScorecard.tsx`
- `src/components/SubjectCycleRow.tsx`
- `src/components/SubjectManager.tsx`

### 4. Questions, activities and settings

Result:

- Fixed: the Question Tracker copied the address's subject into the table's filter with an effect, so each subject switch painted one frame of the previous rows and rendered the table twice (`rerender-derived-state-no-effect`). The filter is now worked out during render. With 900 topics in headless Chromium, median time to switch: about 118 → 75 ms.
- Fixed: the calendar's month and year lists and arrows were new component types on every render of `DatePopup`, so a re-render while it was open remounted them (`rerender-no-inline-components`). Not timed.
- Main chunk unchanged. Question Tracker chunk: 81.12 kB (27.06 kB gzip), 0.19 kB more.
- `npm test`: 184 passed, 4 expected failures. `npm run test:e2e`: all 80 pass.
- Left as is, not timed: memoized table and card rows (opening the topic dialog renders the page of rows again); the settings' topic list rendering on each keystroke of the new-topic field; `content-visibility` for a long history range (two weeks by default). Nothing for `bundle-conditional`: the dialogs and the calendar already load on demand.

- `src/components/AccuracyTargetForm.tsx`
- `src/components/ActivityForms.tsx`
- `src/components/ActivityHistory.tsx`
- `src/components/ActivityRow.tsx`
- `src/components/CheckpointControlList.tsx`
- `src/components/CommitInput.tsx`
- `src/components/DatePicker.tsx`
- `src/components/DatePopup.tsx`
- `src/components/PagesField.tsx`
- `src/components/QuestionControl.tsx`
- `src/components/QuestionDialogs.tsx`
- `src/components/QuestionFields.tsx`
- `src/components/QuestionRowMenu.tsx`
- `src/components/ReviewGapsForm.tsx`
- `src/components/SettingsDialog.tsx`
- `src/components/SubjectSearch.tsx`
- `src/components/SubjectSettings.tsx`
- `src/components/SubjectTopicFields.tsx`
- `src/components/TargetInput.tsx`
- `src/components/TopicPreview.tsx`

### 5. Statistics and progress

Result:

- Fixed: on the Statistics page, the period, cumulative and day/week controls re-rendered every chart and the subject table. Their state now lives in the period panel itself (`rerender-*`: state kept where it is used). With 400 topics in headless Chromium, median from click to the next frame: cumulative 34 → 13 ms, day/week 47 → 20 ms.
- Chunks unchanged: `QuestionStats` 103.90 kB (28.91 kB gzip), chart 333.93 kB (99.54 kB gzip).
- `npm test`: 205 passed, 4 expected failures. `npm run test:e2e`: all 85 pass.
- Left as is: the year view (picking a day takes about 6 ms); not timed: the mock exams chart rendering again when the dialog opens, and tick labels looked up with `find` over at most a few hundred bars. Nothing for `bundle-*`: the chart chunk is already loaded only with the pages that draw charts.

- `src/components/AnnualOverview.tsx`
- `src/components/BarChart.tsx`
- `src/components/MockExams.tsx`
- `src/components/QuestionStats.tsx`
- `src/components/SubjectProgressTable.tsx`
- `src/components/SubjectRanking.tsx`
- `src/components/Tracking.tsx`
- `src/components/stats/Diagnosis.tsx`
- `src/components/stats/Pressure.tsx`
- `src/components/stats/Verdict.tsx`
- `src/components/stats/kit.tsx`
- `src/components/ui/chart.tsx`

### 6. Shared UI pieces

Result:

- No change. No component is defined inside another, and nothing here is memoized that a default value or a new object would defeat. The only static blocks (`PageSkeleton`) render once and read the language, so hoisting them gains nothing.

- `src/components/BlockedNotice.tsx`
- `src/components/ConfirmDialog.tsx`
- `src/components/EmptyState.tsx`
- `src/components/ErrorBoundary.tsx`
- `src/components/ErrorScreen.tsx`
- `src/components/ExpandingDialog.tsx`
- `src/components/Field.tsx`
- `src/components/Modal.tsx`
- `src/components/PageSkeleton.tsx`
- `src/components/PanelHeader.tsx`
- `src/components/SelectMenu.tsx`
- `src/components/SlidingNumber.tsx`
- `src/components/SubjectMark.tsx`
- `src/components/Tip.tsx`
- `src/components/shadcn-space/number-ticker/number-ticker-04.tsx`
- `src/components/ui/context-menu.tsx`
- `src/components/ui/dropdown-menu.tsx`
- `src/components/ui/hover-card.tsx`
- `src/components/ui/popover.tsx`
- `src/components/ui/scroll-area.tsx`
- `src/components/ui/select.tsx`
- `src/components/ui/tooltip.tsx`

## Left out

`src/components/reui/` (234 kB) is a vendored calendar used only by `AvailabilityMonth.tsx`. Editing it makes later updates harder. If wanted, it takes two more batches.
