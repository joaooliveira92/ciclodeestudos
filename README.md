# Ciclo Pré

Client-side study cycle planner with `Ciclo Pré` (planning) and `Execução` (profile, progress per
subject, where to resume and a question-practice ledger): Vite, TypeScript, Preact, Tailwind CSS and SQLite Wasm persisted to OPFS.

```bash
npm install
npm run dev      # development server
npm test         # domain and repository tests
npm run build    # type check and production build in dist/
npm run preview  # serve the build
```

`Controle de Questões` tracks each topic through a first study and four reviews, due 1, 7, 30 and 40 days
after the pass before. `Importar planilha` replaces the ledger with the `Revisões 2025` tab of an `.xlsx`
file, read in the browser. `Estatísticas` counts each pass's questions on that pass's date.

OPFS needs a secure context (`https:` or `localhost`). If it is unavailable, or another tab holds the database,
the app runs on an in-memory database and says so in the top bar.

## Layout

- `src/db` — worker, typed client, schema and SQL
- `src/domain` — calculations, `pt-BR` formatting and input parsing
- `src/components`, `src/state` — UI

`preserveOnInitFailure` in `src/db/db.worker.ts` must stay on: without it, `opfs-sahpool` tries to delete the
stored pool when it fails to start.
