import sqlite3InitModule, { type Database } from '@sqlite.org/sqlite-wasm';
import { beforeEach, describe, expect, it } from 'vitest';
import * as repo from '../src/db/repository';
import type { OnboardingInput } from '../src/db/types';
import { careerAreas } from '../src/domain/areas';
import { isNameTaken } from '../src/domain/catalog';
import { needsOnboarding, rampSchedule } from '../src/domain/onboarding';

const sqlite3 = await sqlite3InitModule();
let db: Database;

beforeEach(() => {
  db = new sqlite3.oo1.DB();
  repo.migrate(db);
});

const TODAY = '2026-03-02';
const input: OnboardingInput = {
  fullName: ' Ana ',
  targetArea: 'Tax',
  goal: 'Revenue Service',
  level: 'beginner',
  examDate: null,
  dailyHours: 5,
  rampUp: true,
  subjects: ['Auditing', 'Tax Law'],
};
const hours = () => repo.getState(db).days.map((d) => d.net_hours);
const week = (h: number) => Array(7).fill(h);

describe('ramp-up schedule', () => {
  it('holds the cap for two weeks and rises by half hours', () => {
    expect(rampSchedule(5, TODAY, null)).toEqual([3, 3, 3.5, 4, 4.5, 5]);
    expect(rampSchedule(4.25, TODAY, null)).toEqual([3, 3, 3.5, 4, 4.25]);
  });

  it('takes larger steps to reach the target before the exam', () => {
    // 28 days: two weeks at the cap and two to rise in.
    expect(rampSchedule(6, TODAY, '2026-03-30')).toEqual([3, 3, 4.5, 6]);
  });

  it('stays at the cap with no week left to rise in', () => {
    expect(rampSchedule(6, TODAY, '2026-03-16')).toEqual([3, 3]);
    expect(rampSchedule(6, TODAY, '2026-03-05')).toEqual([3]);
  });
});

describe('career areas', () => {
  it('name each subject once', () => {
    for (const { subjects } of careerAreas()) {
      subjects.forEach((name, i) => expect(isNameTaken(subjects.slice(0, i).map((s, id) => ({ id, name: s })), name)).toBe(false));
    }
  });
});

describe('first set-up', () => {
  it('is offered only to a brand-new app', () => {
    expect(needsOnboarding(repo.getState(db))).toBe(true);
    repo.updateDay(db, 0, 2);
    expect(needsOnboarding(repo.getState(db))).toBe(false);
    repo.updateDay(db, 0, 0);
    repo.addSubject(db, 'Networks');
    expect(needsOnboarding(repo.getState(db))).toBe(false);
    repo.resetDefaults(db);
    repo.completeOnboarding(db, input, TODAY);
    expect(needsOnboarding(repo.getState(db))).toBe(false);
    repo.resetDefaults(db);
    expect(needsOnboarding(repo.getState(db))).toBe(true);
  });

  it('stores the profile and the first week of the ramp-up', () => {
    repo.completeOnboarding(db, input, TODAY);
    expect(repo.getState(db).profile).toMatchObject({
      full_name: 'Ana',
      target_area: 'Tax',
      next_exam: 'Revenue Service',
      experience_level: 'beginner',
      exam_date: null,
      target_daily_hours: 5,
      ramp_start: TODAY,
      ramp_hours: '3,3,3.5,4,4.5,5',
      ramp_applied: 3,
      onboarded_on: TODAY,
    });
    expect(hours()).toEqual(week(3));
    expect(repo.getState(db).subjects.map((s) => s.name)).toEqual(['Auditing', 'Tax Law']);
  });

  it('stores the scheduling style', () => {
    repo.completeOnboarding(db, { ...input, scheduling: { mode: 'fixed', blockMinutes: 50 } }, TODAY);
    expect(repo.getState(db).config).toMatchObject({ scheduling_mode: 'fixed', base_block_minutes: 50 });
  });

  it.each([
    ['declined', { rampUp: false }],
    ['not a beginner', { level: 'advanced' as const }],
  ])('keeps the target when the ramp-up is %s', (_, patch) => {
    repo.completeOnboarding(db, { ...input, ...patch }, TODAY);
    expect(hours()).toEqual(week(5));
    expect(repo.getState(db).profile.ramp_hours).toBe('');
  });

  it.each([
    ['a blank name', { fullName: ' ' }],
    ['a past exam date', { examDate: TODAY }],
    ['no hours', { dailyHours: 0 }],
  ])('refuses %s, changing nothing', (_, patch) => {
    const before = repo.getState(db);
    expect(() => repo.completeOnboarding(db, { ...input, ...patch }, TODAY)).toThrow();
    expect(repo.getState(db)).toEqual(before);
  });

  it('raises the days that follow it as the weeks arrive, leaving the ones changed by hand', () => {
    repo.completeOnboarding(db, input, TODAY);
    repo.updateDay(db, 6, 0);
    repo.advanceRampUp(db, '2026-03-15');
    expect(hours()).toEqual([3, 3, 3, 3, 3, 3, 0]);
    repo.advanceRampUp(db, '2026-03-16');
    expect(hours()).toEqual([3.5, 3.5, 3.5, 3.5, 3.5, 3.5, 0]);
    repo.advanceRampUp(db, '2027-01-01');
    expect(hours()).toEqual([5, 5, 5, 5, 5, 5, 0]);
    // A clock set back takes nothing away.
    repo.advanceRampUp(db, TODAY);
    expect(hours()).toEqual([5, 5, 5, 5, 5, 5, 0]);
  });

  it('travels in a backup', () => {
    repo.completeOnboarding(db, input, TODAY);
    const before = repo.getState(db);
    const backup = repo.exportData(db);
    repo.resetDefaults(db);
    repo.importData(db, backup);
    expect(repo.getState(db)).toEqual(before);
  });
});
