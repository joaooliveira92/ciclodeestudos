import type { Config, Day, Subject } from '../db/types';

/** Floating-point slack so that a value sitting exactly on a band edge is not flagged. */
const EPSILON = 1e-9;

export const weeklyHours = (days: Day[]) => days.reduce((sum, d) => sum + d.net_hours, 0);

export const cycleHours = (weekly: number, divisor: number) => weekly / divisor;

export const cycleMinutes = (weekly: number, divisor: number) => cycleHours(weekly, divisor) * 60;

export function baseMinutesPerSubject(minutes: number, target: number | null): number | null {
  return target === null || target <= 0 ? null : minutes / target;
}

export const isActive = (s: Subject) => s.name.trim() !== '';

export const isOutOfBand = (minutes: number, config: Config) =>
  minutes < config.ideal_min_minutes - EPSILON || minutes > config.ideal_max_minutes + EPSILON;

export interface CycleItem {
  subject: Subject;
  /** Unrounded; null while the subject count is unknown. */
  allocated: number | null;
}

export function buildCycle(days: Day[], config: Config, subjects: Subject[]) {
  const weekly = weeklyHours(days);
  const hours = cycleHours(weekly, config.cycle_divisor);
  const minutes = cycleMinutes(weekly, config.cycle_divisor);
  const base = baseMinutesPerSubject(minutes, config.target_subject_count);
  const items: CycleItem[] = subjects
    .filter(isActive)
    .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)
    .map((subject) => ({ subject, allocated: base === null ? null : base * subject.emphasis }));

  let totals: { total: number; delta: number; hasRoundingGap: boolean } | null = null;
  if (base !== null) {
    const sum = items.reduce((acc, i) => acc + i.allocated!, 0);
    const roundedCards = items.reduce((acc, i) => acc + Math.round(i.allocated!), 0);
    totals = {
      total: Math.round(sum),
      delta: Math.round(sum - minutes),
      hasRoundingGap: roundedCards !== Math.round(sum),
    };
  }

  return { weekly, hours, minutes, base, items, totals };
}
