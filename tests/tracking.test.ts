import { describe, expect, it } from 'vitest';
import { customPeriod, periodOf, stepPeriod, timeline, unitFor } from '../src/domain/tracking';

const entry = (date: string, minutes = 60) => ({ date, subject_id: 1, minutes });

describe('tracking periods', () => {
  it('start the week on Sunday', () => {
    // 2026-03-10 is a Tuesday.
    expect(periodOf('week', '2026-03-10')).toEqual(['2026-03-08', '2026-03-14']);
    expect(periodOf('week', '2026-03-08')).toEqual(['2026-03-08', '2026-03-14']);
  });

  it('cover whole days, months and years', () => {
    expect(periodOf('day', '2028-02-10')).toEqual(['2028-02-10', '2028-02-10']);
    expect(periodOf('month', '2028-02-10')).toEqual(['2028-02-01', '2028-02-29']);
    expect(periodOf('year', '2028-02-10')).toEqual(['2028-01-01', '2028-12-31']);
  });

  it('step to the neighbouring period, across years and short months', () => {
    expect(periodOf('month', stepPeriod('month', '2026-03-31', -1))).toEqual(['2026-02-01', '2026-02-28']);
    expect(periodOf('month', stepPeriod('month', '2026-12-05', 1))[0]).toBe('2027-01-01');
    expect(periodOf('week', stepPeriod('week', '2027-01-01', -1))).toEqual(['2026-12-20', '2026-12-26']);
    expect(stepPeriod('day', '2026-01-01', -1)).toBe('2025-12-31');
    expect(periodOf('year', stepPeriod('year', '2026-06-01', 1))[0]).toBe('2027-01-01');
  });

  it('reach the ends of the log for dates left empty', () => {
    const log = [entry('2026-01-05'), entry('2026-04-02')];
    expect(customPeriod(log, '2026-03-01', null, null)).toEqual(['2026-01-05', '2026-04-02']);
    expect(customPeriod(log, '2026-05-01', null, null)).toEqual(['2026-01-05', '2026-05-01']);
    expect(customPeriod(log, '2026-05-01', '2026-02-01', null)).toEqual(['2026-02-01', '2026-05-01']);
    expect(customPeriod(log, '2026-05-01', null, '2025-12-01')).toEqual(['2025-12-01', '2025-12-01']);
    expect(customPeriod(log, '2026-05-01', '2026-06-01', null)).toEqual(['2026-06-01', '2026-06-01']);
  });

  it('widen the columns of longer ranges', () => {
    expect(unitFor('2026-01-01', '2026-01-31')).toBe('day');
    expect(unitFor('2026-01-01', '2026-02-01')).toBe('week');
    expect(unitFor('2024-01-01', '2024-12-31')).toBe('week');
    expect(unitFor('2024-01-01', '2025-01-01')).toBe('month');
  });

  it('cut the weeks of a month at its ends', () => {
    const log = [entry('2026-03-31', 10), entry('2026-04-01', 20), entry('2026-04-05', 30)];
    const weeks = timeline(log, '2026-04-01', '2026-04-30', 'week');
    expect(weeks.map((w) => [w.date, w.total])).toEqual([
      ['2026-03-29', 20],
      ['2026-04-05', 30],
      ['2026-04-12', 0],
      ['2026-04-19', 0],
      ['2026-04-26', 0],
    ]);
  });
});
