import { describe, expect, it } from 'vitest';
import { dateOf, formatDate, isoOf, todayInSaoPaulo } from '../src/domain/date';
import { blockTime, emptyProgress, isSegmentFilled, progressRatio, SEGMENTS } from '../src/domain/progress';
import type { Config, Day, Subject } from '../src/db/types';
import { buildCycle, raiseWeek, shortBlocks } from '../src/domain/calc';
import { formatDecimal, formatDelta, formatEmphasis } from '../src/domain/format';
import { commitEmphasis, commitHours, commitSubjectCount, parseDecimal } from '../src/domain/parse';

const days: Day[] = [8, 2, 2, 2, 2, 2, 2].map((net_hours, i) => ({ day_index: i, day_label: `d${i}`, net_hours }));
const config = (target_subject_count: number | null): Config => ({
  cycle_divisor: 3,
  target_subject_count,
  ideal_min_minutes: 50,
  ideal_max_minutes: 90,
  review_gaps: [1], accuracy_target: 85,
  scheduling_mode: 'proportional',
  base_block_minutes: null,
});
const subject = (id: number, name: string, emphasis = 1): Subject => ({
  id,
  name,
  emphasis,
  sort_order: id,
  module_id: null,
  accuracy_target: null, color: null, activated_on: null, active_days: 0, foundation_emphasis: null, short_name: '', is_custom: 1, in_cycle: 1,
  points: null,
  weight: null,
});

describe('buildCycle', () => {
  it('derives the defaults at full precision', () => {
    const cycle = buildCycle(days, config(8), []);
    expect(cycle.weekly).toBe(20);
    expect(formatDecimal(cycle.hours)).toBe('6.67');
    expect(formatDecimal(cycle.minutes)).toBe('400');
    expect(cycle.base).toBeCloseTo(50, 9);
  });

  it('allocates by emphasis and reports the delta', () => {
    const cycle = buildCycle(days, config(8), [subject(1, 'English', 1.5), subject(2, '   ')]);
    expect(cycle.items).toHaveLength(1);
    expect(Math.round(cycle.items[0].allocated!)).toBe(75);
    expect(formatDelta(cycle.totals!.delta)).toBe('-325 min');
  });

  it('shares the cycle among the registered subjects until a number is typed', () => {
    const cycle = buildCycle(days, config(null), [subject(1, 'A'), subject(2, 'B'), subject(3, '  ')]);
    expect(cycle.base).toBeCloseTo(cycle.minutes / 2, 9);
    expect(cycle.totals!.delta).toBe(0);
  });

  it('returns null, never NaN, without a subject count', () => {
    expect(buildCycle(days, config(null), []).base).toBeNull();
    for (const target of [0, -1]) {
      const cycle = buildCycle(days, config(target), [subject(1, 'A')]);
      expect(cycle.base).toBeNull();
      expect(cycle.items[0].allocated).toBeNull();
      expect(cycle.totals).toBeNull();
    }
  });

  it('shares whole minutes that add up to the total', () => {
    const cycle = buildCycle(days, config(7), [subject(1, 'A'), subject(2, 'B'), subject(3, 'C')]);
    expect(cycle.totals).toEqual({ total: 171, delta: -229 });
    // 400 min between 6 is 66.67 each: the four left over go to the first four.
    const even = buildCycle(days, config(null), Array.from({ length: 6 }, (_, i) => subject(i + 1, `S${i}`)));
    expect(even.items.map((i) => i.allocated)).toEqual([67, 67, 67, 67, 66, 66]);
    expect(even.totals).toEqual({ total: 400, delta: 0 });
    const six = buildCycle(days, config(6), [subject(1, 'A'), subject(2, 'B')]);
    expect(six.items.map((i) => i.allocated)).toEqual([67, 66]);
  });
});

describe('scheduling style', () => {
  const set = (scheduling_mode: Config['scheduling_mode'], base_block_minutes: number): Config => ({ ...config(8), scheduling_mode, base_block_minutes });
  const five = [1, 1.25, 0.75, 1, 2].map((emphasis, i) => subject(i + 1, `S${i}`, emphasis));
  const blocks = (c: Config, subjects = five) => buildCycle(days, c, subjects, null, 'post').items.map((i) => i.allocated);

  it('splits 14 h among five subjects into 56 min each when proportional', () => {
    const week = days.map((d) => ({ ...d, net_hours: 2 }));
    const cycle = buildCycle(week, config(null), five.map((s) => ({ ...s, emphasis: 1 })));
    expect(cycle.items.map((i) => i.allocated)).toEqual([56, 56, 56, 56, 56]);
  });

  it('gives every subject the same block when fixed, and is as long as their sum', () => {
    const cycle = buildCycle(days, set('fixed', 40), five);
    expect(cycle.items.map((i) => i.allocated)).toEqual([40, 40, 40, 40, 40]);
    expect(cycle.minutes).toBe(200);
    expect(cycle.totals).toEqual({ total: 200, delta: 0 });
    expect(shortBlocks(cycle.items, cycle.base, set('fixed', 40))).toBeNull();
  });

  it('scales the base block by emphasis when anchored', () => {
    const cycle = buildCycle(days, set('anchored', 40), five, null, 'post');
    expect(cycle.items.map((i) => i.allocated)).toEqual([40, 50, 30, 40, 80]);
    expect(cycle.minutes).toBe(240);
  });

  it('shortens no anchored block below 10 min, nor lengthens a shorter base', () => {
    const half = [subject(1, 'A', 0.5)];
    expect(blocks(set('anchored', 16), half)).toEqual([10]);
    expect(blocks(set('anchored', 5), half)).toEqual([5]);
  });
});

describe('shortBlocks', () => {
  const warn = (target: number | null, subjects: Subject[], week = days) =>
    shortBlocks(buildCycle(week, config(target), subjects, null, 'post').items, buildCycle(week, config(target), subjects).base, config(target));
  const five = (emphasis = 1) => Array.from({ length: 5 }, (_, i) => subject(i + 1, `S${i + 1}`, emphasis));
  /** 24 h a week: a 480 min cycle. */
  const day24: Day[] = days.map((d, i) => ({ ...d, net_hours: i < 6 ? 4 : 0 }));

  it('does not flag blocks longer than the range, which are studied in sessions', () => {
    expect(warn(null, five(), day24)).toBeNull();
    expect(warn(1, [subject(1, 'A')], day24)).toBeNull();
  });

  it('gives one fix for a short average: hours, or a smaller cycle', () => {
    // 400 min between 10 is 40; 10 blocks of 50 need 25 h a week, and 400 min hold 8 of 49,5.
    const ten = Array.from({ length: 10 }, (_, i) => subject(i + 1, 'S'));
    expect(warn(null, ten)).toEqual({ kind: 'average', hours: 25, subjects: 8 });
    expect(warn(10, [])).toEqual({ kind: 'average', hours: 25, subjects: 8 });
    expect(warn(1, [], days.map((d, i) => ({ ...d, net_hours: i ? 0 : 1 })))).toEqual({ kind: 'average', hours: 2.5, subjects: 0 });
  });

  it('names the subjects only emphasis shortens, with the emphasis that is enough', () => {
    // A base of 80 min: 0,5x is 40, and 0,7x is 56.
    const short = warn(5, [subject(1, 'A', 0.5), subject(2, 'B', 0.7)]);
    expect(short).toEqual({ kind: 'emphasis', names: ['A'], emphasis: 0.7 });
  });

  it('is silent while there is nothing to judge or every block is long enough', () => {
    expect(warn(null, [])).toBeNull();
    // A short average that emphasis makes up for.
    expect(warn(10, five(1.5))).toBeNull();
  });
});

describe('raiseWeek', () => {
  const week = (hours: number[]): Day[] => hours.map((net_hours, i) => ({ day_index: i, day_label: `d${i}`, net_hours }));

  it('adds to the studied days with the fewest hours, and leaves rest days alone', () => {
    expect(raiseWeek(week([3, 2, 2, 0]), 8.2).map((d) => [d.day_index, d.net_hours])).toEqual([[1, 2.7], [2, 2.5]]);
    expect(raiseWeek(week([0, 0]), 1).map((d) => d.net_hours)).toEqual([0.5, 0.5]);
    expect(raiseWeek(week([2, 2]), 4)).toEqual([]);
    expect(raiseWeek(week([20, 0]), 25).map((d) => d.net_hours)).toEqual([24, 1]);
  });

  it('ends a short average', () => {
    const subjects = Array.from({ length: 6 }, (_, i) => subject(i + 1, 'S'));
    const before = week([2, 2, 2, 2, 2, 2, 2]);
    const { items, base } = buildCycle(before, config(null), subjects);
    const short = shortBlocks(items, base, config(null));
    expect(short).toMatchObject({ kind: 'average', hours: 15 });
    const changed = raiseWeek(before, 15);
    const after = before.map((d) => changed.find((c) => c.day_index === d.day_index) ?? d);
    const next = buildCycle(after, config(null), subjects);
    expect(shortBlocks(next.items, next.base, config(null))).toBeNull();
  });
});

describe('input rules', () => {
  it('parses comma and dot decimals', () => {
    expect(parseDecimal(' 1.5 ')).toBe(1.5);
    expect(parseDecimal('1.5')).toBe(1.5);
    for (const bad of ['', 'abc', '1,2,3', 'Infinity', '1e3']) expect(parseDecimal(bad)).toBeNull();
  });

  it('commits or reverts each field', () => {
    expect(commitHours('')).toBe(0);
    expect(commitHours('-1')).toBeUndefined();
    expect(commitSubjectCount('')).toBeNull();
    for (const bad of ['0', '-2', '1.5', 'x']) expect(commitSubjectCount(bad)).toBeUndefined();
    expect(commitEmphasis('9')).toBe(2);
    expect(commitEmphasis('0.1')).toBe(0.5);
    expect(commitEmphasis('')).toBeUndefined();
  });

  it('formats in the language in use', () => {
    expect(formatEmphasis(2)).toBe('2.0');
    expect(formatEmphasis(1.5)).toBe('1.5');
    expect(formatDelta(12)).toBe('+12 min');
    expect(formatDelta(-0)).toBe('0 min');
  });
});

describe('execution rules', () => {
  const progress = (total_lessons: number | null, current_lesson: number) => ({
    ...emptyProgress(1),
    total_lessons,
    current_lesson,
  });

  it('fills one block per full 10%', () => {
    const ratio = progressRatio(progress(13, 7));
    expect(Math.round(ratio! * 100)).toBe(54);
    expect(SEGMENTS.filter((k) => isSegmentFilled(ratio, k))).toEqual([10, 20, 30, 40, 50]);
    expect(progressRatio(progress(20, 12))).toBe(0.6);
    expect(progressRatio(progress(10, 12))).toBe(1);
  });

  it('has no ratio without a total', () => {
    expect(progressRatio(progress(null, 3))).toBeNull();
    expect(progressRatio(progress(0, 3))).toBeNull();
  });

  it('computes remaining and excess block time', () => {
    expect(blockTime(80, 50)).toEqual({ remaining: 30, excess: 0 });
    expect(blockTime(80, 95)).toEqual({ remaining: 0, excess: 15 });
    expect(blockTime(null, 95)).toEqual({ remaining: null, excess: 0 });
  });

  it('converts dates without inventing any', () => {
    expect(isoOf(new Date(2026, 2, 5, 23, 59))).toBe('2026-03-05');
    expect(isoOf(dateOf('2024-02-29'))).toBe('2024-02-29');
    expect(formatDate(null)).toBe('');
    expect(formatDate('2026-03-05')).toBe('03/05/2026');
    expect(todayInSaoPaulo(new Date('2026-01-01T02:00:00Z'))).toBe('2025-12-31');
  });
});
