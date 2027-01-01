import { describe, expect, it } from 'vitest';
import type { Activity, StudyLogEntry } from '../src/db/types';
import { compareYears, currentStreak, heatYear, longestStreak, studiedDays, yearTotals } from '../src/domain/annual';
import { commitPages } from '../src/domain/parse';

const entry = (date: string, minutes = 60, subject_id = 1): StudyLogEntry => ({ date, subject_id, minutes });
const days = (...dates: string[]) => studiedDays(dates.map((d) => entry(d)), '9999-12-31');

describe('the year by day', () => {
  it('has every day, leap or not, scaled by the longest', () => {
    expect(heatYear(new Map(), 2026)).toHaveLength(365);
    const year = heatYear(studiedDays([entry('2028-02-29', 100), entry('2028-03-01', 10), entry('2028-03-01', 16, 2)], '2028-12-31'), 2028);
    expect(year).toHaveLength(366);
    expect(year.filter((d) => d.level).map((d) => [d.date, d.minutes, d.level])).toEqual([['2028-02-29', 100, 4], ['2028-03-01', 26, 2]]);
    expect(heatYear(new Map(), 2028).every((d) => d.level === 0)).toBe(true);
  });
});

describe('streaks', () => {
  it('carries over rest days, which add nothing', () => {
    // 2026-03-07 and 08 are a weekend.
    const rest = (date: string) => date === '2026-03-07' || date === '2026-03-08';
    const studied = days('2026-03-06', '2026-03-09');
    expect(currentStreak(studied, '2026-03-09', rest)).toBe(2);
    expect(currentStreak(days('2026-03-06'), '2026-03-09', rest)).toBe(1);
    expect(currentStreak(days('2026-03-05'), '2026-03-09', rest)).toBe(0);
    expect(longestStreak(studied, '', '9999-99-99', rest)).toEqual({ days: 2, from: '2026-03-06', to: '2026-03-09' });
  });

  it('count a day once and run across months, years and 29 February', () => {
    expect(longestStreak(studiedDays([entry('2026-01-01'), entry('2026-01-01', 5, 2)], '2026-12-31'))?.days).toBe(1);
    expect(longestStreak(days('2028-02-28', '2028-02-29', '2028-03-01'))?.days).toBe(3);
    const newYear = days('2025-12-30', '2025-12-31', '2026-01-01');
    expect(longestStreak(newYear)).toEqual({ days: 3, from: '2025-12-30', to: '2026-01-01' });
    expect(longestStreak(newYear, '2026-01-01', '2026-12-31')?.days).toBe(1);
    expect(longestStreak(new Map())).toBeNull();
  });

  it('keep the current one alive until a whole day is missed', () => {
    const studied = days('2026-03-01', '2026-03-02');
    expect(currentStreak(studied, '2026-03-02')).toBe(2);
    expect(currentStreak(studied, '2026-03-03')).toBe(2);
    expect(currentStreak(studied, '2026-03-04')).toBe(0);
  });
});

describe('against the year before', () => {
  const log = [entry('2027-01-10', 100), entry('2027-02-28', 20), entry('2027-03-01', 500), entry('2028-02-29', 180)];

  it('compares the year under way up to the same day, 29/02 with 28/02', () => {
    expect(compareYears(log, 2028, '2028-02-29')).toMatchObject({ partial: true, previousTo: '2027-02-28', minutes: 180, previous: 120, delta: 60, change: 0.5 });
  });

  it('compares a year that is over whole against whole', () => {
    expect(compareYears(log, 2028, '2029-05-01')).toMatchObject({ partial: false, previous: 620 });
  });

  it('has no percentage with nothing before', () => {
    expect(compareYears(log, 2027, '2029-05-01')).toMatchObject({ previous: 0, delta: 620, change: null });
  });
});

describe('totals', () => {
  const activity = (date: string, duration_seconds: number, pause_seconds: number | null, pages_read: number | null) =>
    ({ date, duration_seconds, pause_seconds, pause_count: pause_seconds === null ? null : 1, pages_read }) as Activity;

  it('keep to the year and weigh efficiency by time', () => {
    const activities = [activity('2026-01-01', 90, 10, 3), activity('2026-12-31', 900, 900, null), activity('2026-06-01', 500, null, 4), activity('2025-12-31', 60, 0, 100)];
    const passes = [{ date: '2026-05-01', total: 10, correct: 7 }, { date: '2025-05-01', total: 99, correct: 9 }];
    const totals = yearTotals([entry('2026-01-01', 30), entry('2025-01-01')], activities, passes, 2026);
    expect(totals).toMatchObject({ minutes: 30, exercises: 10, correct: 7, pages: 7, sessions: 3, timed: 2 });
    // 990 of focus over 1900 in all, not the average of 90% and 50%.
    expect(totals.efficiency).toBeCloseTo(990 / 1900);
    expect(yearTotals([], [], [], 2026).efficiency).toBeNull();
  });

  it('take whole pages only', () => {
    expect([commitPages(''), commitPages('0'), commitPages('12')]).toEqual([{ pages: null }, { pages: 0 }, { pages: 12 }]);
    for (const raw of ['-1', '1,5', '10001', 'x']) expect(commitPages(raw)).toHaveProperty('error');
  });
});
