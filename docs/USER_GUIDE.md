# User guide

How to use Study Cycle. Screen names are the English ones; `Settings` > `Language` switches the app to Portuguese.

- [Getting around](#getting-around)
- [Getting started](#getting-started)
- [Today](#today)
- [Study timer](#study-timer)
- [Questions and mock exams](#questions-and-mock-exams)
- [Activities and tracking](#activities-and-tracking)
- [Backup](#backup)
- [Errors and deletions](#errors-and-deletions)
- [Offline use](#offline-use)
- [Language](#language)
- [Keyboard](#keyboard)
- [Screenshots](#screenshots)

## Getting around

The top bar has five sections: `Today`, `Study Cycle` (availability and cycle length), `Questions` (subjects
and `Statistics`), `Activities` (calendar, history, `Tracking` and `Year view`) and `Progress` (where to resume and results by subject). The gear opens
`Settings`, with a search: subjects and topics, review intervals, accuracy target, student profile, theme,
and backups with `Restore defaults`. A topic added there is a row of `Question Tracker`, not yet studied. For a discipline of the catalog, common
exam-notice topics are suggested there, to add one by one or all at once.

## Getting started

Until the week has hours and there is a subject, `Study Cycle` opens with a short guide: enter each day's hours, add the
subjects, then go to `Today`. It also restores a backup.

`Your cycle` lists the subjects in order of study, each with its block in whole minutes; the blocks add up to the cycle
length. `Manage subjects` adds, renames and removes them (a right click or long press on a subject or module opens its actions), and its `Cycle` view draws the cycle as a ring, clockwise in the
order of study. Drag a row with the mouse to change its place. A row's menu (`…` or right click) changes its emphasis and
its place too, and a weight other than 1.0 is shown on the row.

In a brand-new app (no name, no subject, no hours), `Build the cycle` on `Today` first asks for the profile (name and
area) and then the goal, experience level, exam date (or that there is none yet) and hours a day, which go to all
seven days. A beginner asking for more than 3 hours a day is offered a ramp-up: at most 3 hours in the first two
weeks, then half an hour more each week up to the target, in larger steps when the exam is close. It is optional. As
its weeks arrive the app raises the days that still hold the ramp-up's hours; a day changed by hand stays as it is.
Once set up, `Build the cycle` goes straight to `Study Cycle`.
The set-up ends with the [scheduling style](#scheduling-style).

The list of areas is the one in the [catalog](#areas-subjects-and-topics). The chosen area's subjects, with their
topics, are shown before you go on and added to the cycle when you finish; some wait in the progressive plan. `Other`
adds none.

## Areas, subjects and topics

`Catalog`, opened by the `Catalog` button of `Manage subjects` (also `g k`), is where exam areas, their subjects and the
topics of each are kept. A new app starts with Brazilian public-exam areas, written in Portuguese in either language.
An app that already held data starts with an empty catalog; `Reset default catalog` fills it.

Each area is a field, such as `Direito` or `Engenharia`, not one exam, and each discipline is one subject, whose topics
gather what the different areas examine. Areas that once stood for a single post of the CVM, BNDES and Banco Central
notices are replaced by these on the next start; a subject of theirs that you had taken up stays.

- A subject can belong to several areas. It has one name and one list of topics, and a weight of its own in each area.
  The weight goes with the subject when it is added to the cycle, and `Calculate emphasis` uses it from then on.
- Areas, a subject's place in an area, and topics are reordered by dragging or with the arrows. A topic can have
  subtopics (one level) and can be moved to another subject. Time already logged stays on the old subject.
- Two entries side by side can't have the same name, ignoring case, accents and outer spaces.
- The search box filters all three columns. Reordering is paused while it does.
- Unlinking a subject keeps the subject, its topics and its records. Deleting an area, subject or topic says what is
  recorded on it and asks how to handle it: keep, reassign or delete.
- `Reset default catalog` asks first. It gives the default areas their names, subjects and weights back and adds the
  missing default topics; what you created and your records stay.

`Remove` in `Manage subjects` takes a subject of an area out of the cycle only: it and its topics stay in the catalog.

### Scheduling style

The last step of the set-up asks how blocks are sized; `Cycle length` on `Study Cycle` changes it later.

| Style | Each subject's block | Cycle length |
|---|---|---|
| `Proportional` (default) | The cycle split among the subjects, by emphasis | Weekly hours ÷ 3 |
| `Fixed` | The base block; emphasis is not used | Sum of the blocks |
| `Anchored` | Base block × emphasis, at least 10 min | Sum of the blocks |

The base block is 30, 40 or 50 min, or a number you type. Changing the style keeps it and every emphasis. `Fixed` and
`Anchored` don't warn about short blocks, and leave aside the typed number of subjects.

### Study phase

The cycle is in one of two phases. A new cycle starts in `Pre-notice (pré-edital)`, unless the first set-up gets an
exam date less than 100 days away. `Today` and `Study Cycle` show the phase once there is an exam date of today or
later (set it in `Settings`). Without one, the pre-notice phase appears only when a day has more than 8 hours.

| | `Pre-notice (pré-edital)` | `Post-notice (pós-edital)` |
|---|---|---|
| For | The long-horizon foundation | The sprint to a dated exam |
| Hours a day that count | Up to 8; what you typed is kept | All of them |
| Emphasis in the cycle | From 0.75x to 1.5x; what you set is kept | As set |
| Theory | 70% down to 30% | At most 30%, none in the last 14 days |
| Reviews | Fall due on the [review intervals](#question-tracker) | None falls due |
| A subject's share | Emphasis | Emphasis, what is left to cover and recent accuracy |
| Progressive plan | Offers subjects in batches from day 61 | Every queued subject joins the cycle |

The phase never changes by itself. With the exam less than 100 days away, the app asks you to review the switch;
`Notice published: switch to post-notice…` does it at any time, and needs an exam date of today or later. With 100 days
or more left it warns that the sprint is early. Before anything is written, a window shows each subject's emphasis and
minutes before and after, and names the queued subjects that will join. Untick a subject to keep its emphasis.

The suggested emphasis comes from points and weight, as `Calculate emphasis` gives it. `Back to pre-notice…` proposes
the emphases held before the sprint, and is asked for once the exam date has passed.

#### Post-notice without review stages

The cycle keeps its order and its resume point. Only the size of each block changes, and nothing here is stored: it is
read from your topics, lessons, sessions and mock exams up to yesterday, so a block keeps its size through the day.

- **Left to cover:** a topic is covered once it has a first study or any result. The subject's emphasis is multiplied
  by 0.5 plus the share still to cover, by topics or by lessons read, whichever says more is left. Without a lesson
  total the topics may be only part of the syllabus, so that share is never taken below a half. With neither, by 1.
- **Accuracy:** from 10 answers in the last 30 days, by 1.3 below the target and by 0.9 at or above it.
- **Maintenance:** a subject is finished once its lesson total is set and all read (`Lessons read`, on its row in
  `Manage subjects`) and every registered topic is covered. It takes a short slot, in its place in the cycle, for questions
  and error review: half its normal block, up to the ideal minimum, and 1.3 times that while weak.
- **Weak topics:** `Study now` lists up to three topics of the subject below target, from 10 answers in the last 30
  days. Nothing is due and there is nothing to tick off.

In proportional scheduling the maintenance slots come out of the cycle first and the other subjects share the rest, so
the typed number of subjects is left aside. Fixed blocks stay equal, except for maintenance.

`R1`, `R2` and so on, late counts, the review lists and the review charts are hidden, here and in `Question Tracker`
and `Statistics`. Sessions still record their reviews, so going back to the pre-notice phase loses nothing. Results are
entered by saving sessions, or on the first study in `Question Tracker`.

In the post-notice phase the card counts the days down, asks for a full mock exam each week, says how many topics are
left to cover and at what weekly pace, and announces the final
review. In the pre-notice phase, `Today` warns when the last 7 days went more than 30% above the average of the three
weeks before, once there are four weeks of history.

### Progressive plan

The plan brings subjects into the cycle a few at a time. A queued subject gets no time in the cycle; its topics,
reviews and sessions work as usual. Start or stop it at the top of `Manage subjects`: starting keeps your first
8 subjects, in order of study, in the cycle. Any others, and new ones, wait in the queue until you press `Activate`. A row's menu has `Study later`, which moves one back to
the queue; a moon marks the subjects waiting there. A subject activated again resumes the days it had in the cycle.

The first 60 days of the plan are for the core: up to 8 subjects. From day 29 the plan offers one queued subject at a
time until there are 8. From day 61 it offers the queue in batches, bringing the cycle to 9 subjects, then 12 on day 91, 15 on day 121 and 18 on day 151. Beyond 18,
add them by hand. The plan holds 22; `Activate` asks before going past a limit (8 in the core days), and, from 5
active subjects on, before adding one the plan would not add yet. While it is on, the cycle is shared by the active
subjects, and the typed number of subjects is left aside. Stopping and restarting the plan keeps how long each subject
has been studied; Day 1 starts over.

The plan makes its offer on `Today` and in `Manage subjects`, where it also says what is missing. An offer needs, over
the last 28 days, 80% of the planned time studied on active subjects and every one of them studied. The post-notice
[phase](#study-phase) offers none; `Activate` still works by hand.

Each subject of the cycle has an aim for theory and questions, shown on `Today`, under the "i" of the subject to
study, and, in `Manage subjects`, by pointing at the target icon on its row. The aim is 70% theory at the start, sliding to 30% over
the 120 days since the subject joined the plan, or since its first session without one. `Lessons read`, typed on the
subject's row, can make it slide up to twice as fast. In the pre-notice phase, when the accuracy of the last 30 days is
below the subject's target and no better than in the 30 days before (with at least 10 answers in each), the aim gets 10
points of theory back and names up to three weak topics to review. The post-notice phase holds theory lower. Beside the
aim is the split of the last 30 days, where a session saved without question counts, or with none answered, is theory.
It is advice: the block's length doesn't change.

The `Tax` area starts with the plan on: Tax Law, General Accounting, Portuguese Language, Constitutional Law,
Administrative Law, and Logical and Mathematical Reasoning in the cycle, and Statistics, Auditing and Data Analysis
queued.

## Today

`Today` is where the app opens once a subject is registered. It names the block to study (the one left unfinished,
otherwise the next of the cycle) with a button that starts its countdown, lists, before the notice, the reviews due, each ready to
record, and shows the time studied today and this week (Monday to Sunday) against the availability, the streak and
the days to the exam. A block longer than the ideal range
(90 minutes by default) is offered as equal sessions no longer than that, so `Study Cycle` doesn't flag it. Proportional blocks
shorter than the range (50 minutes by default) get one warning above the subjects, with what would fix it: more
hours a week or fewer subjects, or a higher emphasis when only that shortens them. Its button adds the hours to the
studied days with the fewest, or raises the emphasis, and can be undone. With an exam date and question
goals left to meet, it also says how many questions a day they take and the average of the last 30 days. A new student
starts with no hours on any day.

The card also shows where you left that subject: the last topic you studied in it and your last note, with its date,
each from the most recent activity that has one. The button starts the session with that topic; to study another, or
none, pick it through `Study something else`.

The timer bar stays out of this page until a session is under way. `Study something else`, on the block's card, opens it
to pick another subject, topic or countdown.

The time of the session under way or paused is already in today's and the week's figures, before it is saved.

Once something was studied, `Today` also says whether the week is on plan (by what was planned up to yesterday), the
time a day that would meet it over the study days left, and the three weeks before. It never asks a day for more than
its planned hours: when an equal share would, it says to follow the plan, and what doesn't fit in the week is let go,
not carried over. Three whole weeks in a row under 90% of the plan bring a suggestion to review the hours. Past
availability isn't stored, so every week is compared with the current one.

## Study timer

The bar at the foot of every page (on `Today`, once asked for or under way) times a session for one subject, with pauses kept apart. Given a number
of minutes (or the subject's block, with `Block`), it counts down, ends the block at zero and sounds an alarm. A
break then counts down: a fifth of the block, from 5 to 15 minutes. `Skip break` ends it at once, and the next
session is offered when it ends or is skipped. The ended block takes no more time: save or discard it. During a
countdown, double-clicking the clock, or `Settings` > `Timer`, switches between the time left and
the time studied. The tab's title shows the same clock.

While a session runs the screen is kept on, where the browser allows it. Starting a countdown asks permission to
notify you when it ends. A phone locked by hand may suspend the page, and then neither the alarm nor the
notification arrives on time.

If the app was closed or the device asleep for over 5 minutes during a run, it asks whether that time counts.
`Count it` is highlighted when that time still fits in the countdown. Either answer can be taken back with `Undo`.

Saving a paused or ended session shows its focus time, subject, topic and the two question counts. `Add details`
holds the question type, pages, notes and the `Where to continue` box. Closing that window or reloading keeps what was typed, until the session is
saved or discarded.

Saving a session of the block the cycle asks for updates `Where to continue`. A session of any
other subject is only logged, unless you tick the box to continue the cycle from it.
An activity typed by hand follows the same rule, with the same box on its form.

Every move of `Where to continue` made by saving a session, logging an activity or `Finish block and advance`
offers `Undo` for a few seconds. It brings back the position from before and keeps the activity. Only the
latest move can be undone.

`Progress` shows `Where to continue`, which has nothing to type in. If the position is wrong and `Undo` is gone,
`Finish block and advance` skips to the following subject with no time elapsed (repeat it to go round the cycle), and
an activity logged with the box ticked continues the cycle from its subject. Editing or deleting an activity doesn't move the position.

A session begun on an earlier day and paused for more than 3 hours takes no more time: save it, to the day it began, or
discard it. Leaving out time the app was closed since an earlier day ends the session there too.

## Questions and mock exams

`Question Tracker` tracks each topic of a `Study Cycle` subject through a first study and its reviews, by default
four, due 1, 7, 30 and 40 days after the pass before. `Settings` > `Review intervals` changes the days and
how many reviews there are (1 to 10); results recorded for a review later dropped are kept and still shown. While a review is overdue, the ones after it wait for it: they have no date and are not counted as late or due. Under 10 questions a percentage says little, so the tracker shows the counts, such as 2/2, in grey. `Statistics` counts each pass's questions on that pass's date.
It also projects a score from each subject's points and accuracy, ranks what is left to gain against the
target set in `Settings` > `Accuracy target` (85% by default), and simulates the review backlog. A subject or a
topic can have its own target, typed under `Subjects and topics` (a topic's also in its edit dialog); the topic's wins
over its subject's, which wins over the general one. Figures about a whole subject use the subject's. At the top of the page, choose the period and any number of subjects (none means all; `#statistics/3,5`).
The period (today, yesterday, last 7 or 15 days, this or last month, last 6 months, last year, all time or two dates
of your own) sets the questions and time studied shown first; the charts below it show where you stand today and
follow only the subjects. Under the period's totals are the score month by month and the questions of each subject.
The menu of that panel picks the scoring: `Normal` is correct over answered; `Net` is for boards such as Cebraspe,
where each wrong answer cancels a right one (80 right and 20 wrong of 100 is 60%). It applies to that panel and to the
last 7 days shown on `Today`, not to the projections below it. On `Progress`, `By subject` ranks the subjects by share of correct
answers, worst or best first, and each opens onto its topics, the weakest first.

The first session saved with a topic, timed or typed, is that topic's first study, which schedules its first review,
unless the topic already has a date or results. A later session of a topic on or after the day a review is due records
that review, dated by the session. Naming a topic when editing a session does the same. Sessions saved by earlier
versions are left as they were.

A session can also record the questions answered in it, when saved by the timer, typed by hand or edited. They count
once, in the subject's totals, the charts and the topic's goal on its date. Those of a session that recorded the first
study or a review are that pass's result in `Question Tracker` (a review done without questions shows as 0 of 0),
so there is no need to type them again; other sessions' questions don't enter the passes or the retention curve. Those
of a session with no topic show as `No topic`, and are not in `Question Tracker`.

Editing a session updates the pass it recorded. Deleting it makes the review due again, and removes the result from
the first study but keeps its date, which the reviews count from: clear it in `Question Tracker` if the session was
a mistake. A result changed by hand in `Question Tracker` is left as typed.

`Mock exams` records mock exams: date, title, questions, right answers, an optional score and notes, and if wanted each
subject's share. It lists them with the change from the one before and charts the share of correct answers. The
subjects' shares count in their accuracy like a session's results; what a breakdown leaves over belongs to no subject. Hours per week come from the daily log (see
[Activities and tracking](#activities-and-tracking)).

## Activities and tracking

`Activities` records net study time for a subject and, if wanted, one of its contents (a topic of `Question
Tracker`), with its date, start time, duration and notes. Its calendar shows each day's total and count; choosing a
day lists its activities under that day's totals, and choosing an activity edits or deletes it. `History` groups them by day, over the last
two weeks by default, filtered by subject, content and dates. The subject and content selectors can register new ones,
and the edit screen can rename them.

The timer bar at the foot of the page starts, pauses and resumes a session, and asks how it went when it is saved.
The session is kept in the browser, so a reload doesn't lose it. It also counts the
pauses you resume from and their time, and a saved session shows them with its efficiency: focus time over focus plus pause time. The pause
that ends a session isn't counted, and manual entries have no pause data, so they show a dash. A running one keeps counting while the app is
closed: pause before leaving, or correct the time afterwards. The date and start time are Sao Paulo's.

A session can also record the pages read in it. `Year view`, under `Activities`, shows one year at a time: its time,
exercises, pages and efficiency (focus over focus plus pause time, across the sessions that have pause data), the
change in time from the year before, the longest and current streaks of studied days (a weekday with no hours planned neither counts nor breaks one, going by the current availability), and a square for every day,
shaded by the time studied; choosing one shows what was recorded on it. The year under way is compared with the
previous one up to the same day; a finished year, whole with whole. A studied day is one with time in the daily log,
so time typed in the past as hours studied counts, and questions alone don't.

Study time is recorded only through the timer and activities. Earlier versions also had a lesson-by-lesson grid and
a “where I stopped” screen, where hours studied, lessons, pages and question ranges were typed by hand. Both screens
were removed. What they stored stays in the database and in backups, old backups still restore, and time typed as
hours studied stays in the statistics, on the day it was typed; time typed before the daily log existed has no date
and isn't shown by period.

An activity's time is added to the subject's total and to the daily log, rounded to whole minutes (at least one);
editing moves it and deleting takes it back.
`Tracking` charts that log in two views. `Study time` totals each subject over a day, week, month, year
or the whole log. `Timeline` stacks the subjects in columns: one per day of a week, or one per week of a month.
Weeks there start on Sunday. The arrows step through periods, and `Custom` takes a start and an end date; one
left empty reaches the end of the log, and both left empty show everything. A range chosen that way is drawn by day
up to 31 days, by week up to 366, then by month. In the timeline the eight most studied subjects have their own
series; the rest share `Others`.

Each subject has a colour, shown as a small mark beside its name and in the charts of `Tracking`. It follows the order
of registration, and repeats past eight subjects.

## Backup

Once there is history, `Today` asks for a backup, below the day's reviews, if none was exported on the device in the
last 7 days; `Not now` hides the reminder for 3. `Data and backup` shows the date of the last one, and warns when the browser hasn't promised
to keep the data.

Chromium browsers on computers can also back up on their own: `Automatic backup` (in `Data and backup`, or `Make it
automatic` on the reminder) asks for a file once and rewrites it after each change. An empty history is never
written, and restoring a file or `Restore defaults` turns it off, so the file isn't overwritten with older or
emptied data. A browser may ask for permission again on a later visit; `Today` then offers `Resume`.

`Settings` > `Data and backup` > `Export backup` saves every stored row to a JSON file, and `Restore backup` replaces the data
with a file's, offering `Undo`. A bad file changes nothing. After the first write the app asks the browser to keep its storage.

Restoring a backup keeps a running timer only if its subject is the same in the restored data.

## Errors and deletions

A refused write is reported in a toast with its reason. Deleting a subject, module or topic outside the catalog offers
`Undo` for a few seconds, and asks first if there is history to lose. Deletions in the catalog ask first and can't be
undone.

## Offline use

The app keeps a copy of itself, so that it opens without a connection. A new version shows from the load after the one that finds it. Nothing is stored ahead when data saver is on.

OPFS needs a secure context (`https:` or `localhost`). If it is unavailable, or another tab holds the database,
the app shows why and offers to try again instead of opening, so nothing is typed that would not be saved.

## Language

The app speaks English (`en-US`) and Portuguese (`pt-BR`). It starts in Portuguese for a browser set to `pt-BR` and in
English for any other. `Settings` > `Language` switches between them at once, without reloading: texts, dates, numbers,
durations, the subject suggestions and their topics (not the exam areas, subjects and topics already stored). The choice is kept per device, like the theme, outside backups
and `Restore defaults`. What was typed is stored as typed, including the subjects taken from the suggestions. The names in this guide are the English ones.

## Keyboard

The app can be driven the way Vim is. `?` opens and closes the list of commands, `j` and `k` select rows, `g` goes
to a page (`gq` for `Question Tracker`, `gk` for `Catalog`), `,` reaches the settings and `f` labels every control on screen so it can
be typed. Resting the pointer on a control, or selecting a row, shows its keys.
On a touch screen no keys are shown, on controls or in menus; with a keyboard attached the commands still work.

## Screenshots

The data shown is made up.

### Study Cycle

![Weekly availability, cycle duration and the generated study cycle](screenshots/study-cycle.png)

### Question Tracker

![Ledger of topics with the first study and each review](screenshots/questions.png)

### Progress

![Where to resume](screenshots/progress.png)

### Statistics

![Projected score, points at stake and retention curve](screenshots/statistics.png)
