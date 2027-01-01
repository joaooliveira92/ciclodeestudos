# Roadmap

In order. Items come from gaps noted in pull requests, `INVARIANTS.md` and a review of the app in December 2026.

## Now

- [x] **Offline support.** A service worker keeps a copy of the app, see `docs/ARCHITECTURE.md`.

## Next

- [x] **"Revisar hoje" after midnight** (F14): the filter keeps the day it was chosen on.
- [x] **A failed database upgrade** (F15) should say so, not open an empty app.
- [x] **First run:** until a number of subjects is typed, "Seu ciclo" uses the number registered.
- [x] **Step labels:** "Etapa" numbers only the `Ciclo Pré` sequence; the Execução cards say "Execução".
- [x] **Phones:** "Seu ciclo" stays below the steps, with a "Ver seu ciclo" button above them.
- [ ] **Other browsers:** check Safari, Firefox and real phones.

## Later, needs a decision

- [ ] **Review reminders.** Notifications while the app is closed need a push server.
- [ ] **Sync between devices.** Needs a server and accounts; today `Exportar backup` is the only way to move data.

## Not planned

- The dense visual restyle (issue #15).

`INVARIANTS.md` lists the other edge cases that do not hold (F10–F13).
