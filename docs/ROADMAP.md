# Roadmap

In order. Items come from gaps noted in pull requests, `INVARIANTS.md` and a review of the app in December 2026.

## Now

- [ ] **Offline support.** The data already lives in the browser; the app itself should open without a connection.

## Next

- [ ] **"Revisar hoje" after midnight** (F14): the filter keeps the day it was chosen on.
- [ ] **A failed database upgrade** (F15) should say so, not open an empty app.
- [ ] **First run:** "Seu ciclo" shows only dashes until the number of subjects is typed. Consider defaulting to
      the number registered.
- [ ] **Step labels:** make the "Etapa" numbering consistent across pages.
- [ ] **Phones:** check where "Seu ciclo" sits on `Ciclo Pré`; it was at the bottom of the page.
- [ ] **Other browsers:** check Safari, Firefox and real phones.

## Later, needs a decision

- [ ] **Review reminders.** Notifications while the app is closed need a push server.
- [ ] **Sync between devices.** Needs a server and accounts; today `Exportar backup` is the only way to move data.

## Not planned

- The dense visual restyle (issue #15).

`INVARIANTS.md` lists the other edge cases that do not hold (F10–F13).
