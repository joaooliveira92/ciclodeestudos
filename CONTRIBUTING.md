# Contributing

## Ways to help

- [Report a bug or request a feature](https://github.com/joaooliveira92/ciclodeestudos/issues)
- Review [open pull requests](https://github.com/joaooliveira92/ciclodeestudos/pulls)
- Fix something in the docs, from a typo to a missing explanation
- Check the app in Safari, Firefox and on real phones, which is [still open on the roadmap](docs/ROADMAP.md)

## Build and run

You need Node.js 22, the version CI uses.

```bash
git clone https://github.com/joaooliveira92/ciclodeestudos.git
cd ciclodeestudos
npm install
npm run dev
```

| Command | What it does |
|---|---|
| `npm run dev` | Development server (no service worker) |
| `npm run build` | Type check and production build in `dist/` |
| `npm run preview` | Serves the build |
| `npm run lint` | Oxlint, type-aware |
| `npm test` | Domain, repository, architecture and language tests |
| `npm run test:e2e` | Builds the app and runs it in a real browser |

## Tests

The browser tests need Chromium, installed once:

```bash
npx playwright install chromium
```

They run against the production build, so the Content-Security-Policy applies, and fail on any script error or
failed request. GitHub Actions runs both suites on pull requests and on pushes to `main`.

The arithmetic proofs in [`docs/INVARIANTS.md`](docs/INVARIANTS.md) are checked separately:

```bash
pip install z3-solver
```

```bash
python verify/proofs.py
```

The proofs transcribe the source, so a change to a proved function needs the same change in `verify/proofs.py`.

## Coding guidelines

[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) explains the layout. Before changing code, know these:

- **Layers.** Imports go one way only. See [the table](docs/ARCHITECTURE.md#imports-between-layers).
- **Effects.** Derive values during render, or do the work in the event that causes it. To follow something outside
  the app, write a hook in `src/state/`.
- **Types.** No new `any`, `@ts-ignore`, `@ts-expect-error` or `@ts-nocheck`.
- **Writes.** A write answers with only what it changed, so a new one has to name every slice it can change.
- **Tables.** A new table has to be added to `TABLES` in `src/db/repository.ts`, or backups will miss it.
- **Language.** Identifiers, comments, tests, commits and docs are in English. A component writes no text of its own:
  put it in `src/locales/en-US/` and `src/locales/pt-BR/`, one file each at the same path, join them with
  `messages(en, pt)`, and look it up where it is shown, never when the module loads. `tests/locales.test.ts` checks this.
- **External hosts.** A new one has to be listed in `vite.config.ts`, which builds the Content-Security-Policy.

The architecture tests keep exact counts of the existing exceptions. Lower them when you remove one; don't raise them.

## Pull requests

- Keep one change per pull request, and say why it is needed.
- Run `npm run lint`, `npm test` and `npm run test:e2e` before opening it.
- Update [`docs/USER_GUIDE.md`](docs/USER_GUIDE.md) when behaviour changes, and the screenshots when a screen does.
