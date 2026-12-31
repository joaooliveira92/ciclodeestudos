import type { Config, Day, Subject } from '../db/types';

export const weeklyHours = (days: Day[]) => days.reduce((sum, d) => sum + d.net_hours, 0);

export const cycleHours = (weekly: number, divisor: number) => weekly / divisor;

export const cycleMinutes = (weekly: number, divisor: number) => cycleHours(weekly, divisor) * 60;

export function baseMinutesPerSubject(minutes: number, target: number | null): number | null {
  return target === null || target <= 0 ? null : minutes / target;
}

export const isActive = (s: Subject) => s.name.trim() !== '';

/** Judged on the whole minutes shown, so the warning never contradicts them. */
export const isOutOfBand = (minutes: number, config: Config) =>
  Math.round(minutes) < config.ideal_min_minutes || Math.round(minutes) > config.ideal_max_minutes;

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
