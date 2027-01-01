# Handoff: language separation (unfinished)

Delete this file before opening the pull request.

## Task (from the user)

Follow strict language separation across the entire repository; no file mixes English and Portuguese.

1. Identifiers (files, folders, variables, functions, types, components, CSS classes, database tables and
   columns, error codes), comments, JSDoc, commit messages, PR descriptions, test names and repository docs are
   English only. No user-facing copy hardcoded in components, hooks or logic files.
2. Support `en-US` and `pt-BR` at runtime through typed i18n, with one single-language locale file or module per
   language and identical keys, enforced by type check or tests. Format dates, numbers and durations with `Intl`
   for the active locale. A language switcher, persisted locally; default `en-US` when nothing is saved or the
   browser locale is not `pt-BR`.
3. Acceptance: no Portuguese outside the `pt-BR` locale files and locale-switching tests; no hardcoded UI
   strings in components or workers; switching updates all visible text and formatted values at once, without
   reloading data.

`CLAUDE.md` says: carry the task through, open the pull request, watch it, and merge into `main` once there are
no conflicts and CI passes. No pull request exists yet.

## Done (branch `claude/jolly-cerf-brf3tu`)

- Texts are in `src/locales/{en-US,pt-BR}/`, mirroring `src/`; `messages(en, pt)` types `pt` against `en`.
- Live switching: `localized()` in `src/i18n/locale.ts`, `src/state/useLocale.ts`, `Root` in `src/main.tsx`,
  `setLocale` sent to the database worker, `src/page.ts` (lang, description, manifest).
- Subject catalog and topics moved to `locales/*/catalog.ts`; units to `locales/*/units.ts`.
- Page addresses, settings section ids and stored priorities renamed. `locales/pt-BR/legacy.ts` keeps old
  priorities, old bookmarks and the `ciclo-pre` storage prefix working (`tests/legacy.test.ts`).
- Unit tests translated (last run: 222 passed, 4 expected failures). Browser tests mostly translated.

## Left

1. Fix the browser tests: 95 pass, 7 fail (`npm run test:e2e -- --trace off`). All look like stale expectations:
   - `activities` countdown: expects `Estudado 00:02:00`, the app says `Studied 00:02:00`.
   - `activities` subject search: an expected value or combobox differs; read `error-context.md`.
   - `language`: after switching, the `Disciplinas e assuntos` button is not found; check the title in
     `locales/pt-BR/components/SettingsDialog.ts`.
   - `mocks`: list text differs, probably number format or wording.
   - `settings` review intervals: `R3 de Routing` → `R3 of Routing`, and swap `31\/03` to `03\/31`.
   - `stats` countdown: expects `Questions per day`, the app says `Questions a day`.
   - `writes` custom period: check the wording and date shown for the chosen period.
2. Look for leftover Portuguese in `e2e/` and `tests/`, including unaccented words and fixtures, and `DD/MM`
   dates that should be `MM/DD` (negative assertions would pass silently).
3. Add tests for the acceptance criteria: Portuguese outside `pt-BR`, and literal UI text in JSX.
4. Docs: `README.md`, `CONTRIBUTING.md` ("Texts" guideline), `docs/ARCHITECTURE.md` (layers, Translations),
   `docs/USER_GUIDE.md` (Portuguese UI names, new default language, no reload), `docs/INVARIANTS.md`,
   `docs/ROADMAP.md`; check `docs/REFACTOR_PLAN.md` and `verify/proofs.py`.
5. Screenshots in `docs/screenshots/` show the Portuguese UI and have Portuguese file names: retake in `en-US`
   and rename, updating links.
6. Run `npm run build`, `npm test`, browser tests; open the PR, watch, merge.

## To tell the user at the end

- People with no saved choice and a non-`pt-BR` browser now see English.
- The repository name, its URLs and the `ciclo-pre` storage prefix stay, to keep links and saved data.
