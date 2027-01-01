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
- `src/i18n` — the two languages
- `src/components`, `src/state` — UI
- `docs/INVARIANTS.md`, `verify/` — what the code relies on, proved or disproved

A write answers with only what it changed (`WRITES` in `src/db/repository.ts`), and `src/db/patch.ts` merges
that into the screen. A new write has to name every slice it can change, foreign key actions included.

## Imports between layers

`tests/architecture.test.ts` reads the syntax tree of `src/` and fails on an import that goes the wrong way:

| Folder | May import of our own code |
|---|---|
| `i18n` | `i18n` |
| `domain` | `domain`, `i18n`, `db/types` |
| `db` (runs in a worker) | `db`, `domain`, `i18n` |
| `state` | `state`, `domain`, `i18n`, `db/types`, `db/client`, `db/patch` |
| `keys` | `keys`, `state`, `i18n` |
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

Only `Ciclo Pré` is in the first script; `Hoje`, other pages and dialogs are fetched on first use (`src/views.tsx`,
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

Each file keeps its own texts, both languages side by side, in `messages(pt, en)` (`src/i18n/locale.ts`), and the
type check refuses a key missing from either. Shared words are in `src/i18n/common.ts`. The database worker is told
the language when it starts, so its refusals match the page's.

## Keyboard commands

All commands live in `src/keys/keymap.ts`, which the key handler, the tooltips and the list read.

## Motion

`src/motion.css` holds the decorative motion: button feedback, the highlight that slides between navigation
entries and toggles (`useThumb`), the animated dropdowns and the scroll-driven effects. Result rows glide to
their new place (`useFlip`). The scroll effects need CSS scroll-driven animations, so a browser without them
shows the page still. Reduced motion turns the movement off.
