import type { Config, Day, StudyPhase, Subject } from '../db/types';
import { HOURS_MAX } from './parse';
import { phaseDays, phaseEmphasis } from './phase';
import { isQueued, planTarget } from './plan';

export const weeklyHours = (days: Day[]) => days.reduce((sum, d) => sum + d.net_hours, 0);

export const cycleHours = (weekly: number, divisor: number) => weekly / divisor;

export const cycleMinutes = (weekly: number, divisor: number) => cycleHours(weekly, divisor) * 60;

export function baseMinutesPerSubject(minutes: number, target: number | null): number | null {
  return target === null || target <= 0 ? null : minutes / target;
}

/** What `anchored` never shortens a block below, unless the block itself is shorter. */
const ANCHORED_MIN = 10;

export const anchoredMinutes = (block: number, emphasis: number) =>
  Math.max(Math.min(ANCHORED_MIN, block), Math.round(block * emphasis));

export const isActive = (s: Subject) => s.name.trim() !== '' && s.in_cycle === 1;

/**
 * Only a short block is a problem: one longer than the range is studied in sessions (`nextSession`).
 * Judged on the whole minutes shown, so the warning never contradicts them.
 */
export const isTooShort = (minutes: number, config: Config) => Math.round(minutes) < config.ideal_min_minutes;

/** Whole minutes adding up to the rounded total: what is left over goes to the largest fractions, earliest first on a tie. */
function wholeMinutes(exact: number[]) {
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
  const minutes = exact.map(Math.floor);
  const left = Math.round(sum(exact)) - sum(minutes);
  const byFraction = exact.map((_, i) => i).sort((a, b) => exact[b] - minutes[b] - (exact[a] - minutes[a]));
  for (const i of byFraction.slice(0, left)) minutes[i]++;
  return minutes;
}

export interface CycleItem {
  subject: Subject;
  /** Whole minutes; null while the subject count is unknown. */
  allocated: number | null;
}

export function buildCycle(days: Day[], config: Config, subjects: Subject[], planStart: string | null = null, phase: StudyPhase = 'pre') {
  const weekly = weeklyHours(phaseDays(days, phase));
  const active = subjects.filter((s) => isActive(s) && !isQueued(s, planStart)).sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);
  const cycle = (minutes: number, base: number | null, shares: number[] | null) => {
    const items: CycleItem[] = active.map((subject, i) => ({ subject, allocated: shares && shares[i] }));
    let totals: { total: number; delta: number } | null = null;
    if (shares) {
      const total = shares.reduce((a, b) => a + b, 0);
      // Between the two numbers shown, so the footer adds up.
      totals = { total, delta: total - Math.round(minutes) };
    }
    return { weekly, hours: minutes / 60, minutes, base, items, totals };
  };

  const { scheduling_mode: mode, base_block_minutes: block } = config;
  // The blocks are set, so the cycle is as long as they add up to, whatever the week holds.
  if (mode !== 'proportional') {
    const shares = active.map((s) => (mode === 'fixed' ? block! : anchoredMinutes(block!, phaseEmphasis(s.emphasis, phase))));
    return cycle(shares.reduce((a, b) => a + b, 0), block, shares);
  }

  const minutes = cycleMinutes(weekly, config.cycle_divisor);
  // Until a number is typed, the cycle is shared by the subjects registered.
  const base = baseMinutesPerSubject(minutes, planTarget(config, planStart) ?? active.length);
  return cycle(minutes, base, base === null ? null : wholeMinutes(active.map((subject) => base * phaseEmphasis(subject.emphasis, phase))));
}

export type ShortBlocks =
  /** The average is short: `hours` a week would fix it, and so would a cycle of up to `subjects` (0: of none). */
  | { kind: 'average'; hours: number; subjects: number }
  /** Only emphasis shortens these; `emphasis` is the least that brings them into the range. */
  | { kind: 'emphasis'; names: string[]; emphasis: number };

/** The one thing to warn about the cycle's blocks, with its fix; null while they are long enough. */
export function shortBlocks(items: CycleItem[], base: number | null, config: Config): ShortBlocks | null {
  // A length the student picked is not a problem to report.
  if (base === null || config.scheduling_mode !== 'proportional') return null;
  const short = items.filter((i) => isTooShort(i.allocated!, config));
  // With a number typed and no subject yet, the average is all there is to judge.
  if (items.length ? short.length === 0 : !isTooShort(base, config)) return null;
  const min = config.ideal_min_minutes;
  // Of `min` or more, and not below it: a share of 49.5 can be rounded either way.
  if (base >= min) {
    return { kind: 'emphasis', names: short.map((i) => i.subject.name), emphasis: Math.ceil((min / base) * 10) / 10 };
  }
  const count = config.target_subject_count ?? items.length;
  return {
    kind: 'average',
    hours: Math.ceil((min * count * config.cycle_divisor) / 6) / 10,
    // The cycle is `base * count` minutes long.
    subjects: Math.floor((base * count) / min),
  };
}

/**
 * The days to change for the week to reach `weekly` hours: half an hour at a time, to the studied day with the
 * fewest. Rest days are used only once those are full.
 */
export function raiseWeek(days: Day[], weekly: number, max = HOURS_MAX): Day[] {
  const next = days.map((d) => ({ ...d }));
  const studied = next.filter((d) => d.net_hours > 0);
  let missing = weekly - weeklyHours(days);
  while (missing > 1e-9) {
    const room = (days: Day[]) => days.filter((d) => d.net_hours < max);
    const day = (room(studied).length ? room(studied) : room(next)).sort((a, b) => a.net_hours - b.net_hours)[0];
    if (!day) break;
    const step = Math.min(0.5, missing, max - day.net_hours);
    day.net_hours = Math.round((day.net_hours + step) * 100) / 100;
    missing -= step;
  }
  return next.filter((d, i) => d.net_hours !== days[i].net_hours);
}
