import type { Config, Day, Subject } from '../db/types';

export const weeklyHours = (days: Day[]) => days.reduce((sum, d) => sum + d.net_hours, 0);

export const cycleHours = (weekly: number, divisor: number) => weekly / divisor;

export const cycleMinutes = (weekly: number, divisor: number) => cycleHours(weekly, divisor) * 60;

export function baseMinutesPerSubject(minutes: number, target: number | null): number | null {
  return target === null || target <= 0 ? null : minutes / target;
}

export const isActive = (s: Subject) => s.name.trim() !== '';

/**
 * Only a short block is a problem: one longer than the range is studied in sessions (`nextSession`).
 * Judged on the whole minutes shown, so the warning never contradicts them.
 */
export const isTooShort = (minutes: number, config: Config) => Math.round(minutes) < config.ideal_min_minutes;

export interface CycleItem {
  subject: Subject;
  /** Unrounded; null while the subject count is unknown. */
  allocated: number | null;
}

export function buildCycle(days: Day[], config: Config, subjects: Subject[]) {
  const weekly = weeklyHours(days);
  const hours = cycleHours(weekly, config.cycle_divisor);
  const minutes = cycleMinutes(weekly, config.cycle_divisor);
  const active = subjects.filter(isActive).sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);
  // Until a number is typed, the cycle is shared by the subjects registered.
  const base = baseMinutesPerSubject(minutes, config.target_subject_count ?? active.length);
  const items: CycleItem[] = active.map((subject) => ({
    subject,
    allocated: base === null ? null : base * subject.emphasis,
  }));

  let totals: { total: number; delta: number; hasRoundingGap: boolean } | null = null;
  if (base !== null) {
    const sum = items.reduce((acc, i) => acc + i.allocated!, 0);
    const roundedCards = items.reduce((acc, i) => acc + Math.round(i.allocated!), 0);
    totals = {
      total: Math.round(sum),
      // Between the two numbers shown, so the footer adds up.
      delta: Math.round(sum) - Math.round(minutes),
      hasRoundingGap: roundedCards !== Math.round(sum),
    };
  }

  return { weekly, hours, minutes, base, items, totals };
}

export type ShortBlocks =
  /** The average is short: `hours` a week would fix it, and so would a cycle of up to `subjects` (0: of none). */
  | { kind: 'average'; hours: number; subjects: number }
  /** Only emphasis shortens these; `emphasis` is the least that brings them into the range. */
  | { kind: 'emphasis'; names: string[]; emphasis: number };

/** The one thing to warn about the cycle's blocks, with its fix; null while they are long enough. */
export function shortBlocks(items: CycleItem[], base: number | null, config: Config): ShortBlocks | null {
  if (base === null) return null;
  const short = items.filter((i) => isTooShort(i.allocated!, config));
  // With a number typed and no subject yet, the average is all there is to judge.
  if (items.length ? short.length === 0 : !isTooShort(base, config)) return null;
  const min = config.ideal_min_minutes;
  // The least that is shown as `min`.
  const least = min - 0.5;
  if (!isTooShort(base, config)) {
    return { kind: 'emphasis', names: short.map((i) => i.subject.name), emphasis: Math.ceil((least / base) * 10) / 10 };
  }
  const count = config.target_subject_count ?? items.length;
  return {
    kind: 'average',
    hours: Math.ceil((min * count * config.cycle_divisor) / 6) / 10,
    // The cycle is `base * count` minutes long.
    subjects: Math.floor((base * count) / least),
  };
}
