import { describe, expect, it } from 'vitest';
import { commitDate, formatDate, todayInSaoPaulo } from '../src/domain/date';
import { blockTime, emptyProgress, isSegmentFilled, progressRatio, SEGMENTS } from '../src/domain/progress';
import type { Config, Day, Subject } from '../src/db/types';
import { buildCycle } from '../src/domain/calc';
import { formatDecimal, formatDelta, formatEmphasis } from '../src/domain/format';
import { commitEmphasis, commitHours, commitSubjectCount, parseDecimal } from '../src/domain/parse';

const days: Day[] = [8, 2, 2, 2, 2, 2, 2].map((net_hours, i) => ({ day_index: i, day_label: `d${i}`, net_hours }));
const config = (target_subject_count: number | null): Config => ({
  cycle_divisor: 3,
  target_subject_count,
  ideal_min_minutes: 50,
  ideal_max_minutes: 90,
  review_gaps: [1], accuracy_target: 85,
});
const subject = (id: number, name: string, emphasis = 1): Subject => ({
  id,
  name,
  emphasis,
  sort_order: id,
  module_id: null,
  points: null,
  weight: null,
});

describe('buildCycle', () => {
  it('derives the defaults at full precision', () => {
    const cycle = buildCycle(days, config(8), []);
    expect(cycle.weekly).toBe(20);
    expect(formatDecimal(cycle.hours)).toBe('6,67');
    expect(formatDecimal(cycle.minutes)).toBe('400');
    expect(cycle.base).toBeCloseTo(50, 9);
  });

  it('allocates by emphasis and reports the delta', () => {
    const cycle = buildCycle(days, config(8), [subject(1, 'Português', 1.5), subject(2, '   ')]);
    expect(cycle.items).toHaveLength(1);
    expect(Math.round(cycle.items[0].allocated!)).toBe(75);
    expect(formatDelta(cycle.totals!.delta)).toBe('-325 min');
  });

  it('returns null, never NaN, without a subject count', () => {
    for (const target of [null, 0, -1]) {
      const cycle = buildCycle(days, config(target), [subject(1, 'A')]);
      expect(cycle.base).toBeNull();
      expect(cycle.items[0].allocated).toBeNull();
      expect(cycle.totals).toBeNull();
    }
  });

  it('totals the unrounded values and notes the rounding gap', () => {
    const cycle = buildCycle(days, config(7), [subject(1, 'A'), subject(2, 'B'), subject(3, 'C')]);
    expect(cycle.totals).toEqual({ total: 171, delta: -229, hasRoundingGap: false });
    const six = buildCycle(days, config(6), [subject(1, 'A'), subject(2, 'B')]);
    expect(six.totals).toEqual({ total: 133, delta: -267, hasRoundingGap: true });
  });
});

describe('input rules', () => {
  it('parses comma and dot decimals', () => {
    expect(parseDecimal(' 1,5 ')).toBe(1.5);
    expect(parseDecimal('1.5')).toBe(1.5);
    for (const bad of ['', 'abc', '1,2,3', 'Infinity', '1e3']) expect(parseDecimal(bad)).toBeNull();
  });

  it('commits or reverts each field', () => {
    expect(commitHours('')).toBe(0);
    expect(commitHours('-1')).toBeUndefined();
    expect(commitSubjectCount('')).toBeNull();
    for (const bad of ['0', '-2', '1,5', 'x']) expect(commitSubjectCount(bad)).toBeUndefined();
    expect(commitEmphasis('9')).toBe(2);
    expect(commitEmphasis('0,1')).toBe(0.5);
    expect(commitEmphasis('')).toBeUndefined();
  });

  it('formats in pt-BR', () => {
    expect(formatEmphasis(2)).toBe('2,0');
    expect(formatEmphasis(1.5)).toBe('1,5');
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
    expect(commitDate('05/03/2026')).toBe('2026-03-05');
    expect(commitDate('05032026')).toBe('2026-03-05');
    expect(commitDate('')).toBeNull();
    for (const bad of ['31/02/2026', '00/01/1900', 'ontem', '1/1/26']) expect(commitDate(bad)).toBeUndefined();
    expect(formatDate(null)).toBe('');
    expect(formatDate('2026-03-05')).toBe('05/03/2026');
    expect(todayInSaoPaulo(new Date('2026-01-01T02:00:00Z'))).toBe('2025-12-31');
  });
});
