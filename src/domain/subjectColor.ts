/** The colours of subjects, as slots of the `--cat-n` variables. */
export const COLOR_SLOTS = 8;

/** A slot per subject by order of registration, so reordering the cycle repaints nothing. */
export function colorSlots(subjects: { id: number }[]) {
  const ids = subjects.map((s) => s.id).sort((a, b) => a - b);
  return new Map(ids.map((id, i) => [id, (i % COLOR_SLOTS) + 1]));
}

/**
 * Slots for the series of one chart, at most `COLOR_SLOTS` of them: each keeps its subject's colour
 * unless another series already has it, and then takes a free one.
 */
export function chartSlots(ids: number[], slots: Map<number, number>) {
  const taken = new Set<number>();
  const chosen = new Map<number, number>();
  for (const id of ids) {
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
