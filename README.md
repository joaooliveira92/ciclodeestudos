# Ciclo Pré

Client-side study cycle planner with `Ciclo Pré` (planning) and execution (profile, progress per
subject, where to resume and a question-practice ledger): Vite, TypeScript, Preact, Tailwind CSS and SQLite Wasm persisted to OPFS.

## Screenshots

The data shown is made up.

### Ciclo Pré

![Weekly availability, cycle duration and the generated study cycle](docs/screenshots/ciclo-pre.png)

### Controle de Questões

![Ledger of topics with the first study and each review](docs/screenshots/questoes.png)

### Progresso

![Where to resume and progress per subject](docs/screenshots/execucao.png)

### Estatísticas

![Projected score, points at stake and retention curve](docs/screenshots/estatisticas.png)

## Study timer

The bar at the foot of every page times a session for one subject, with pauses kept apart. Given a number
of minutes (or the subject's block, with `Bloco`), it counts down, pauses at zero and sounds an alarm. During a
countdown, double-clicking the clock, or `Configurações` > `Cronômetro`, switches between the time left and
the time studied. If
the app was closed or the computer asleep for over 5 minutes during a run, it asks whether that time counts.
Saving a session can update `Onde continuar`.

## Getting started

```bash
npm install
npm run dev      # development server
npm test         # domain and repository tests
npm run test:e2e # builds the app and runs it in a real browser
npm run build    # type check and production build in dist/
npm run preview  # serve the build
```

## Features

`Hoje` is where the app opens once a subject is registered. It names the block to study (the one left unfinished,
otherwise the next of the cycle) with a button that starts its countdown, lists the reviews due, each ready to
record, and shows the time studied today and this week (Monday to Sunday) against the availability, the streak and
the days to the exam. With an exam date and question goals left to meet, it also says how many questions a day they
take and the average of the last 30 days. A new student starts with no hours on any day.

The button times at most the cycle's ideal maximum (90 minutes): a longer block is split into equal sessions. A day
with no hours planned is rest: it neither counts in a streak nor breaks it, judged by the current availability.

Once something was studied, `Hoje` also says whether the week is on plan (by what was planned up to yesterday), the
time a day that would meet it over the study days left, and the three weeks before. Three whole weeks in a row under
90% of the plan bring a suggestion to review the hours. Past availability isn't stored, so every week is compared with
the current one.

`Controle de Questões` tracks each topic of a `Ciclo Pré` subject through a first study and its reviews, by default
four, due 1, 7, 30 and 40 days after the pass before. `Configurações` > `Intervalos de revisão` changes the days and
how many reviews there are (1 to 10); results recorded for a review later dropped are kept and still shown. `Estatísticas` counts each pass's questions on that pass's date.
It also projects a score from each subject's points and accuracy, ranks what is left to gain against the
target set in `Configurações` > `Meta de acerto` (85% by default), and simulates the review backlog. A subject or a
topic can have its own target, typed under `Disciplinas e assuntos` (a topic's also in its edit dialog); the topic's wins
over its subject's, which wins over the general one. Figures about a whole subject use the subject's. Choosing a
subject narrows the page to it (`#estatisticas/3`). `Por disciplina` ranks the subjects by share of correct
answers, worst or best first, and each opens onto its topics, the weakest first.

A session can also record the questions answered in it, when saved by the timer, typed by hand or edited. They
count in the subject's totals, the charts and the topic's goal on its date, but not in the passes, the review
schedule or the retention curve. Those of a session with no topic show as `Sem assunto`, and are not in
`Controle de Questões`. A set typed in both places counts twice.

`Simulados` records mock exams: date, title, questions, right answers, an optional score and notes, and if wanted each
subject's share. It lists them with the change from the one before and charts the share of correct answers. The
subjects' shares count in their accuracy like a session's results; what a breakdown leaves over belongs to no subject. Hours per week come from changes to `CH estudada`, dated the
day they are typed; time recorded before this log existed has no date and isn't shown there.

`Atividades` records net study time for a subject and, if wanted, one of its contents (a topic of `Controle de
Questões`), with its date, start time, duration and notes. Its calendar shows each day's total and count; choosing a
day lists its activities, and choosing an activity edits or deletes it. `Histórico` groups them by day, over the last
two weeks by default, filtered by subject, content and dates. The subject and content selectors can register new ones,
and the edit screen can rename them.

The timer bar at the foot of every page starts, pauses and resumes a session, and asks for notes when it is saved.
The session is kept in the browser, so a reload doesn't lose it. It also counts the
pauses you resume from and their time, and shows the efficiency: focus time over focus plus pause time. The pause
that ends a session isn't counted, and manual entries have no pause data, so they show a dash. A running one keeps counting while the app is
closed: pause before leaving, or correct the time afterwards. The date and start time are São Paulo's.

A session can also record the pages read in it. `Visão anual`, under `Atividades`, shows one year at a time: its time,
exercises, pages and efficiency (focus over focus plus pause time, across the sessions that have pause data), the
change in time from the year before, the longest and current streaks of studied days, and a square for every day,
shaded by the time studied; choosing one shows what was recorded on it. The year under way is compared with the
previous one up to the same day; a finished year, whole with whole. A studied day is one with time in the daily log,
so hours typed into `CH estudada` count, and questions alone don't.

An activity's time is added to `CH estudada` and to the daily log, rounded to whole minutes (at least one); editing
moves it and deleting takes it back, and `CH estudada` can't be typed below what a subject's activities add up to.
`Acompanhamento` charts that log in two views. `Tempo de estudo` totals each subject over a day, week, month, year
or the whole log. `Linha do tempo` stacks the subjects in columns: one per day of a week, or one per week of a month.
Weeks there start on Sunday. The arrows step through periods, and `Customizar` takes a start and an end date; one
left empty reaches the end of the log, and both left empty show everything. A range chosen that way is drawn by day
up to 31 days, by week up to 366, then by month. In the timeline the eight most studied subjects have their own
series; the rest share `Outras`.

Each subject has a colour, shown as a small mark beside its name and in the charts of `Acompanhamento`. It follows the order
of registration, and repeats past eight subjects.

The top bar has five sections: `Hoje`, `Ciclo Pré`, `Questões` (subjects and `Estatísticas`), `Atividades` (calendar,
history, `Acompanhamento` and `Visão anual`) and `Progresso` (where to resume and where you stopped). The gear opens
`Configurações`, with a search: subjects and topics, review intervals, accuracy target, student profile, theme,
and backups with `Restaurar padrões`. A topic added there is a row of `Controle de Questões`, not yet studied. For a discipline of the catalog, common
exam-notice topics are suggested there, to add one by one or all at once.

Restoring a backup keeps a running timer only if its subject is the same in the restored data.

The browser tests need Chromium (`npx playwright install chromium`) and fail on any script error or failed request.
GitHub Actions runs both suites on pull requests and on pushes to `main`.

The parts not needed for the first page are fetched while the browser is idle, unless data saver is on.

## Language

`Configurações` > `Idioma` switches between Portuguese (`pt-BR`, the default) and English (`en-US`): texts, dates,
numbers, the discipline catalog and its suggested topics. The choice is kept per device, like the theme, outside
backups and `Restaurar padrões`; changing it reloads the page. What was typed is stored as typed. The names in this
README are the Portuguese ones, and the installed app's manifest stays in Portuguese.

Each file keeps its own texts, both languages side by side, in `messages(pt, en)` (`src/i18n/locale.ts`), and the
type check refuses a key missing from either. Shared words are in `src/i18n/common.ts`. The database worker is told
the language when it starts, so its refusals match the page's.

## Keyboard

The app can be driven the way Vim is. `?` opens and closes the list of commands, `j` and `k` select rows, `g` goes
to a page (`gq` for `Controle de Questões`), `,` reaches the settings and `f` labels every control on screen so it can
be typed. Resting the pointer on a control, or selecting a row, shows its keys. All commands live in
`src/keys/keymap.ts`, which the key handler, the tooltips and the list read.

## Motion

`src/motion.css` holds the decorative motion: button feedback, the highlight that slides between navigation
entries and toggles (`useThumb`), the animated dropdowns and the scroll-driven effects. Result rows glide to
their new place (`useFlip`). The scroll effects need CSS scroll-driven animations, so a browser without them
shows the page still. Reduced motion turns the movement off.

## Offline

The build writes `sw.js` (`src/sw.js` plus the list of built files), which keeps a copy of the app so that it opens
without a connection. The page is served from that copy without waiting for the network, so a new deploy shows from
the load after the one that finds it. The previous build's files are kept for tabs still running it. Nothing is stored
ahead when data saver is on, and the dev server has no service worker.

The built page also starts the database worker itself, so SQLite downloads alongside the app instead of after it.

OPFS needs a secure context (`https:` or `localhost`). If it is unavailable, or another tab holds the database,
the app shows why and offers to try again instead of opening, so nothing is typed that would not be saved.

## Errors and deletions

A refused write is reported in a toast with its reason. Deleting a subject, module or topic offers `Desfazer`
for a few seconds (`restore` in `src/db/repository.ts`), and asks first if there is history to lose. A part that
fails to load reloads the page once per build, unless offline.

## Backup

Once there is history, `Hoje` asks for a backup if none was exported on the device in the last 7 days; `Agora não`
hides the reminder for 3. `Dados e backup` shows the date of the last one, and warns when the browser hasn't promised
to keep the data.

Chromium browsers on computers can also back up on their own: `Backup automático` (in `Dados e backup`, or `Fazer
automaticamente` on the reminder) asks for a file once and rewrites it after each change. An empty history is never
written, and restoring a file or `Restaurar padrões` turns it off, so the file isn't overwritten with older or
emptied data. A browser may ask for permission again on a later visit; `Hoje` then offers `Reativar`.

`Configurações` > `Dados e backup` > `Exportar backup` saves every stored row to a JSON file, and `Restaurar backup` replaces the data
with a file's, offering `Desfazer`. The file is loaded into the app's own schema in one transaction
(`importData` in `src/db/repository.ts`), so a bad file changes nothing. A new table has to be added to `TABLES`
there. After the first write the app asks the browser to keep its storage (`navigator.storage.persist`).

## Layout

- `src/db` — worker, typed client, schema and SQL
- `src/domain` — calculations, formatting and input parsing
- `src/i18n` — the two languages
- `src/components`, `src/state` — UI
- `docs/INVARIANTS.md`, `verify/` — what the code relies on, proved or disproved

A write answers with only what it changed (`WRITES` in `src/db/repository.ts`), and `src/db/patch.ts` merges
that into the screen. A new write has to name every slice it can change, foreign key actions included.

## Loading and headers

Only `Ciclo Pré` is in the first script; `Hoje`, other pages and dialogs are fetched on first use (`src/views.tsx`,
`src/lazy.tsx`). The build adds a Content-Security-Policy to `index.html`, so a new external host has to be
listed in `vite.config.ts`. `public/_headers` sets caching and security headers on Netlify and Cloudflare Pages;
other hosts need the same in their own config, plus Brotli or gzip for `.js`, `.css` and `.wasm`.

`preserveOnInitFailure` in `src/db/db.worker.ts` must stay on: without it, `opfs-sahpool` tries to delete the
stored pool when it fails to start.

## License

[MIT](LICENSE)
