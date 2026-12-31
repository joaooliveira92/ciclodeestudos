/** The colours of subjects, as slots of the `--cat-n` variables. */
export const COLOR_SLOTS = 8;

/** The slot a subject has when none is chosen: by order of registration, so reordering the cycle repaints nothing. */
export function automaticSlots(subjects: { id: number }[]) {
  const ids = subjects.map((s) => s.id).sort((a, b) => a - b);
  return new Map(ids.map((id, i) => [id, (i % COLOR_SLOTS) + 1]));
}

/** A slot per subject: the chosen one, else the automatic one, which choosing elsewhere leaves alone. */
export function colorSlots(subjects: { id: number; color?: number | null }[]) {
  const slots = automaticSlots(subjects);
  for (const s of subjects) if (s.color) slots.set(s.id, s.color);
  return slots;
}

/**
 * Slots for the series of one chart, at most `COLOR_SLOTS` of them: each keeps its subject's colour
 * unless another series already has it, and then takes a free one.
 */
export function chartSlots(ids: number[], slots: Map<number, number>, picked = new Set<number>()) {
  const taken = new Set<number>();
  const chosen = new Map<number, number>();
  // A colour the student picked is settled before the automatic ones.
  for (const id of [...ids].sort((a, b) => Number(picked.has(b)) - Number(picked.has(a)))) {
    const own = slots.get(id)!;
    if (taken.has(own)) continue;
    taken.add(own);
    chosen.set(id, own);
  }
  let free = 1;
  for (const id of ids) {
    if (chosen.has(id)) continue;
    while (taken.has(free)) free++;
    taken.add(free);
    chosen.set(id, free);
  }
  return chosen;
}
