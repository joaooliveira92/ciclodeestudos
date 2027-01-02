import sqlite3InitModule, { type Database } from '@sqlite.org/sqlite-wasm';
import { beforeEach, describe, expect, it } from 'vitest';
import * as repo from '../src/db/repository';
import { buildCycle } from '../src/domain/calc';
import { areaSubjects } from '../src/domain/curriculum';

const sqlite3 = await sqlite3InitModule();
let db: Database;

beforeEach(() => {
  db = new sqlite3.oo1.DB();
  repo.migrate(db);
});

const DAY_1 = '2026-01-01';
const DAY_60 = '2026-03-01';
const DAY_61 = '2026-03-02';

const add = (count: number) => {
  const from = repo.getState(db).subjects.length;
  for (let i = from; i < from + count; i++) repo.addSubject(db, `S${i}`);
};
const subjects = () => repo.getState(db).subjects;
const inCycle = () => {
  const { days, config, subjects, profile } = repo.getState(db);
  return buildCycle(days, config, subjects, profile.plan_start).items.map((i) => i.subject.name);
};
const queued = () => subjects().filter((s) => s.activated_on === null).map((s) => s.id);
const activateAll = (today: string) => queued().forEach((id) => repo.activateSubject(db, id, today));

describe('progressive plan', () => {
  it('keeps the subjects already there in the cycle and queues the ones added after', () => {
    add(8);
    repo.setPlan(db, true, DAY_1);
    add(1);
    expect(inCycle()).toHaveLength(8);
    expect(queued()).toHaveLength(1);
    // Starting again must not move Day 1.
    repo.setPlan(db, true, DAY_61);
    expect(repo.getState(db).profile.plan_start).toBe(DAY_1);
    repo.setPlan(db, false, DAY_61);
    expect(inCycle()).toHaveLength(9);
    expect(subjects().every((s) => s.activated_on === DAY_61)).toBe(true);
  });

  it('queues all but the first 8 when it starts', () => {
    add(23);
    repo.setPlan(db, true, DAY_1);
    expect(inCycle()).toEqual(['S0', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7']);
    expect(queued()).toHaveLength(15);
  });

  it('keeps the days a subject had in the cycle while it waits in the queue', () => {
    add(1);
    repo.setPlan(db, true, DAY_1);
    const { id } = subjects()[0];
    repo.queueSubject(db, id, DAY_60);
    // Queuing it again adds nothing.
    repo.queueSubject(db, id, DAY_61);
    repo.activateSubject(db, id, DAY_61);
    expect(subjects()[0]).toMatchObject({ activated_on: DAY_61, active_days: 59 });
    // Stopping and restarting the plan keeps the age: 59 days before the queue and none since.
    repo.setPlan(db, false, DAY_61);
    expect(subjects()[0].active_days).toBe(59);
    repo.setPlan(db, true, DAY_61);
    expect(subjects()[0].active_days).toBe(59);
  });

  it('does not count the time queued as studied when the plan is stopped and started again', () => {
    add(1);
    repo.setPlan(db, true, DAY_1);
    const { id } = subjects()[0];
    repo.addActivity(db, { date: DAY_1, subjectId: id, topicId: null, seconds: 3600, startTime: '08:00', mode: 'manual', notes: '' });
    repo.queueSubject(db, id, DAY_60);
    repo.setPlan(db, false, '2026-12-01');
    // Back in the cycle, it ages again from here.
    expect(subjects()[0]).toMatchObject({ activated_on: '2026-12-01', active_days: 59 });
    // Stopping a stopped plan changes nothing.
    repo.setPlan(db, false, '2026-12-05');
    expect(subjects()[0].activated_on).toBe('2026-12-01');
    repo.setPlan(db, true, '2026-12-11');
    expect(subjects()[0]).toMatchObject({ activated_on: '2026-12-11', active_days: 69 });
  });

  it('lets any number be activated by hand', () => {
    repo.setPlan(db, true, DAY_1);
    add(23);
    activateAll(DAY_1);
    expect(inCycle()).toHaveLength(23);
  });

  it('records the day each subject joined, and shares the whole cycle among the active ones', () => {
    repo.updateDay(db, 0, 6);
    repo.updateConfig(db, { target_subject_count: 20 });
    repo.setPlan(db, true, DAY_1);
    add(3);
    const [a, b, c] = queued();
    repo.activateSubject(db, a, DAY_1);
    repo.activateSubject(db, b, DAY_61);
    expect(subjects().map((s) => s.activated_on)).toEqual([DAY_1, DAY_61, null]);
    const { days, config } = repo.getState(db);
    expect(buildCycle(days, config, subjects(), DAY_1).items.map((i) => i.allocated)).toEqual([60, 60]);
    repo.queueSubject(db, b, DAY_61);
    expect(queued()).toEqual([b, c]);
  });

  it('skips queued subjects when the cycle advances', () => {
    add(1);
    repo.setPlan(db, true, DAY_1);
    add(1);
    repo.advanceCursorBlock(db, DAY_1);
    repo.advanceCursorBlock(db, DAY_1);
    const only = subjects()[0].id;
    expect(repo.getState(db).cursor).toMatchObject({ stopped_subject_id: only, next_subject_id: only });
  });

  it('survives a backup', () => {
    repo.setPlan(db, true, DAY_1);
    add(2);
    repo.activateSubject(db, queued()[0], DAY_1);
    const backup = repo.exportData(db);
    const before = repo.getState(db);
    repo.resetDefaults(db);
    repo.importData(db, backup);
    expect(repo.getState(db)).toEqual(before);
  });

  it('queues nothing during a sprint to the exam', () => {
    const input = { fullName: 'Ana', targetArea: 'Tax', goal: 'Revenue', level: 'advanced' as const, examDate: '2026-02-15', dailyHours: 4, rampUp: false };
    const names = Array.from({ length: 10 }, (_, i) => `S${i}`);
    repo.completeOnboarding(db, { ...input, subjects: names.slice(0, 9), queued: names.slice(9) }, DAY_1);
    expect(repo.getState(db).profile).toMatchObject({ study_phase: 'post', plan_start: DAY_1 });
    expect(inCycle()).toEqual(names);
    repo.setPlan(db, false, DAY_1);
    repo.setPlan(db, true, DAY_1);
    expect(inCycle()).toEqual(names);
  });

  it('starts with the set-up of a tax student: six in the cycle, two queued', () => {
    const { catalog } = repo.getState(db);
    const area = catalog.areas.find((a) => a.slug === 'area-fiscal')!;
    const named = (queued: number) => areaSubjects(catalog, area.id).filter((s) => s.link.queued === queued).map((s) => s.subject.name);
    const tax = { name: area.name, subjects: named(0), queued: named(1) };
    repo.completeOnboarding(
      db,
      { fullName: 'Ana', targetArea: tax.name, goal: 'Revenue Service', level: 'advanced', examDate: null, dailyHours: 4, rampUp: false, subjects: tax.subjects, queued: tax.queued },
      DAY_1,
    );
    expect(repo.getState(db).profile.plan_start).toBe(DAY_1);
    expect(inCycle()).toEqual(tax.subjects);
    expect([tax.subjects.length, queued().length]).toEqual([6, 2]);
  });

});
