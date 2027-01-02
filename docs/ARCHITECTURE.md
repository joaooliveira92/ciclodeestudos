# Architecture

How the code is put together. See also [`INVARIANTS.md`](INVARIANTS.md) for what it relies on.

- [Source layout](#source-layout)
- [Imports between layers](#imports-between-layers)
- [Storage](#storage)
- [Loading and headers](#loading-and-headers)
- [Service worker](#service-worker)
- [Errors](#errors)
- [Translations](#translations)
- [Keyboard commands](#keyboard-commands)
- [Motion](#motion)

## Source layout

- `src/db` — worker, typed client, schema and SQL
- `src/domain` — calculations, formatting and input parsing
- `src/i18n` — the active language and how texts and formatters follow it
- `src/locales` — the texts, one folder per language, mirroring `src/`
- `src/components`, `src/state` — UI
- `docs/INVARIANTS.md`, `verify/` — what the code relies on, proved or disproved

A write answers with only what it changed (`WRITES` in `src/db/repository.ts`), and `src/db/patch.ts` merges
that into the screen. A new write has to name every slice it can change, foreign key actions included.

The catalog (`src/db/catalog.ts`) shares the `subjects` and `topics` tables with the study records, so a subject is one
row however many areas link it. `subjects.in_cycle` is 1 in the cycle, 0 out of it but still listed for its history,
and NULL in the catalog only. Every change goes through one request, `editCatalog`. The default catalog is written
when the database is created or on request, never on an ordinary load.

## Imports between layers

`tests/architecture.test.ts` reads the syntax tree of `src/` and fails on an import that goes the wrong way:

| Folder | May import of our own code |
|---|---|
| `i18n` | `i18n`, `locales` |
| `locales` | `locales`, `db/types` |
| `domain` | `domain`, `i18n`, `locales`, `db/types` |
| `db` (runs in a worker) | `db`, `domain`, `i18n`, `locales` |
| `state` | `state`, `domain`, `i18n`, `locales`, `db/types`, `db/client`, `db/patch` |
| `keys` | `keys`, `state`, `i18n`, `locales` |
| the rest (UI) | anything, but from `db` only `db/types` |

`domain`, `db` and `i18n` use no UI library, and only `db` opens SQLite.

## Storage

A restored backup is loaded into the app's own schema in one transaction
(`importData` in `src/db/repository.ts`), so a bad file changes nothing. A new table has to be added to `TABLES`
there. After the first write the app asks the browser to keep its storage (`navigator.storage.persist`).

OPFS needs a secure context (`https:` or `localhost`).

`preserveOnInitFailure` in `src/db/db.worker.ts` must stay on: without it, `opfs-sahpool` tries to delete the
stored pool when it fails to start.

## Loading and headers

Only the study cycle page is in the first script; the today page, other pages and dialogs are fetched on first use (`src/views.tsx`,
`src/lazy.tsx`). The build adds a Content-Security-Policy to `index.html`, so a new external host has to be
listed in `vite.config.ts`. `public/_headers` sets caching and security headers on Netlify and Cloudflare Pages;
other hosts need the same in their own config, plus Brotli or gzip for `.js`, `.css` and `.wasm`.

The parts not needed for the first page are fetched while the browser is idle, unless data saver is on.

## Service worker

The build writes `sw.js` (`src/sw.js` plus the list of built files), which keeps a copy of the app so that it opens
without a connection. The page is served from that copy without waiting for the network, so a new deploy shows from
the load after the one that finds it. The previous build's files are kept for tabs still running it. Nothing is stored
ahead when data saver is on, and the dev server has no service worker.

The built page also starts the database worker itself, so SQLite downloads alongside the app instead of after it.

## Errors

A refused write is reported in a toast with its reason. `restore` in `src/db/repository.ts` undoes a deletion. A part that
fails to load reloads the page once per build, unless offline.

## Translations

`src/locales/en-US` and `src/locales/pt-BR` hold one file for each file of `src/` that has text, with the same keys:
the Portuguese object is typed as the English one, so a missing or extra key fails the type check. A file joins its
two with `messages(en, pt)` (`src/i18n/locale.ts`), which picks the language when a text is read. Anything built from
the language, such as an `Intl` formatter or a list of labels, is wrapped in `localized`.

Choosing a language notifies `src/state/useLocale.ts`, which renders the screen again without reloading the data, and
tells the database worker, so its refusals match. So no module may read a text while loading
(`tests/locales.test.ts`).

`src/locales/pt-BR/legacy.ts` is not a translation: it holds the Portuguese values the app once stored or linked to, so
that saved data, backups and bookmarks keep working.
Neither are `src/locales/pt-BR/seed.ts` and `subjects.ts`: the default catalog is domain data, in Portuguese in either
language.

## Keyboard commands

All commands live in `src/keys/keymap.ts`, which the key handler, the tooltips and the list read.

## Motion

`src/motion.css` holds the decorative motion: button feedback, the highlight that slides between navigation
entries and toggles (`useThumb`), the animated dropdowns and the scroll-driven effects. Result rows glide to
their new place (`useFlip`). The scroll effects need CSS scroll-driven animations, so a browser without them
shows the page still. Reduced motion turns the movement off.
