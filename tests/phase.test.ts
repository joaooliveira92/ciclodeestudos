import sqlite3InitModule, { type Database } from '@sqlite.org/sqlite-wasm';
import { beforeEach, describe, expect, it } from 'vitest';
import { ROUND_COUNT, type Config, type Day, type Subject } from '../src/db/types';
import * as repo from '../src/db/repository';
import { buildCycle } from '../src/domain/calc';
import { addDays } from '../src/domain/calendar';
import { emptyProgress } from '../src/domain/progress';
import { dueReviews } from '../src/domain/today';
import {
  defaultPhase,
  foundationEmphases,
  mockDue,
  phaseDays,
  proposedPhase,
  sprintEmphases,
  volumeSpike,
} from '../src/domain/phase';

const TODAY = '2026-03-01';

const subject = (id: number, patch: Partial<Subject> = {}): Subject => ({
  id, name: `S${id}`, emphasis: 1, sort_order: id, module_id: null, points: null, weight: null, accuracy_target: null, color: null, activated_on: null, active_days: 0, foundation_emphasis: null, short_name: '', is_custom: 1, in_cycle: 1, ...patch,
});
const week = (hours: number): Day[] => Array.from({ length: 7 }, (_, i) => ({ day_index: i, day_label: '', net_hours: hours }));

describe('the study phase', () => {
  it('starts in post-notice only with an exam less than 100 days away', () => {
    expect([null, addDays(TODAY, 100), addDays(TODAY, 99), TODAY, addDays(TODAY, -1)].map((d) => defaultPhase(d, TODAY))).toEqual([
      'pre', 'pre', 'post', 'post', 'pre',
    ]);
  });

  it('is proposed, and never changed, when the dates disagree with it', () => {
    const proposed = (study_phase: 'pre' | 'post', exam_date: string | null) => proposedPhase({ study_phase, exam_date }, TODAY);
    expect(proposed('pre', addDays(TODAY, 99))).toBe('post');
    expect(proposed('pre', addDays(TODAY, 100))).toBeNull();
    // A sprint the student forced with the exam far away is warned about, not undone.
    expect(proposed('post', addDays(TODAY, 300))).toBeNull();
    expect(proposed('post', null)).toBe('pre');
    expect(proposed('post', addDays(TODAY, -1))).toBe('pre');
  });

  it('caps the foundation’s day and its emphases without changing what is stored', () => {
    const subjects = [subject(1, { emphasis: 2 }), subject(2, { emphasis: 0.5 })];
    const config = { scheduling_mode: 'anchored', base_block_minutes: 40 } as Config;
    const minutes = (phase: 'pre' | 'post') => buildCycle(week(10), config, subjects, null, phase).items.map((i) => i.allocated);
    expect([minutes('pre'), minutes('post')]).toEqual([[60, 30], [80, 20]]);
    expect(phaseDays(week(10), 'pre')[0].net_hours).toBe(8);
    expect(phaseDays(week(10), 'post')[0].net_hours).toBe(10);
    expect(subjects[0].emphasis).toBe(2);
  });

  it('asks for a mock exam each week', () => {
    const mock = (date: string) => [{ date }] as Parameters<typeof mockDue>[0];
    expect([mockDue([], TODAY), mockDue(mock(addDays(TODAY, -7)), TODAY), mockDue(mock(addDays(TODAY, -6)), TODAY)]).toEqual([true, true, false]);
  });

  it('flags a week far above the three before it, once there are four of them', () => {
    const studied = (recent: number, weeks = 4) =>
      new Map([[TODAY, recent], ...Array.from({ length: weeks - 1 }, (_, i) => [addDays(TODAY, -7 * (i + 1)), 300] as const)]);
    expect(volumeSpike(studied(600), TODAY)).toBeNull();
    const enough = studied(600).set(addDays(TODAY, -27), 1);
    expect(volumeSpike(enough, TODAY)).toBe(100);
    expect(volumeSpike(new Map(enough).set(TODAY, 390), TODAY)).toBeNull();
    // Too little before for a jump to mean anything.
    expect(volumeSpike(new Map([[TODAY, 600], [addDays(TODAY, -27), 60]]), TODAY)).toBeNull();
  });

  it('puts a review of high priority first in the sprint', () => {
    const topic = (id: number, studied: string, priority: 'high' | null) => ({
      id, topic: `T${id}`, priority, subject_id: null, accuracy_target: null, parent_topic_id: null, sort_order: 0, is_custom: 1,
      rounds: Array.from({ length: ROUND_COUNT }, (_, i) => ({ date: i === 0 ? studied : null, total: null, correct: null })),
    });
    const topics = [topic(1, addDays(TODAY, -20), null), topic(2, addDays(TODAY, -2), 'high')];
    const order = (first: boolean) => dueReviews(topics, TODAY, [1], first).map((r) => r.topic.id);
    expect([order(false), order(true)]).toEqual([[1, 2], [2, 1]]);
  });
});

describe('the sprint’s emphases', () => {
  const suggest = (given: Partial<Parameters<typeof sprintEmphases>[0]>) =>
    Object.fromEntries(
      sprintEmphases({ subjects: [], progress: [], practice: [], accuracyTarget: 85, added: new Set(), ...given }).map((c) => [c.id, c.emphasis]),
    );
  const studied = (...ids: number[]) => ids.map((id) => ({ ...emptyProgress(id), studied_minutes: 60 }));

  it('favour what the notice scores high', () => {
    expect(suggest({ subjects: [subject(1, { points: 30 }), subject(2, { points: 10 })] })).toEqual({ 1: 1.5, 2: 0.8 });
  });

  it('favour weak accuracy and what the notice added', () => {
    const practice = [{ id: 1, total: 20, accuracy: 0.5 }, { id: 2, total: 20, accuracy: 0.9 }, { id: 3, total: 5, accuracy: 0 }];
    const subjects = [1, 2, 3, 4].map((id) => subject(id));
    expect(suggest({ subjects, practice, progress: studied(1, 2, 3, 4), added: new Set([4]) })).toEqual({ 1: 1.3, 2: 0.9, 4: 1.3 });
  });

  it('de-prioritise theory never started, but not while nothing was started', () => {
    const subjects = [subject(1), subject(2)];
    expect(suggest({ subjects })).toEqual({});
    expect(suggest({ subjects, progress: studied(1) })).toEqual({ 2: 0.6 });
  });

  it('are undone from what was held before', () => {
    expect(foundationEmphases([subject(1, { emphasis: 1.5, foundation_emphasis: 1 }), subject(2)])).toEqual([{ id: 1, emphasis: 1 }]);
  });
});

describe('switching phases', () => {
  let db: Database;
  beforeEach(async () => {
    const sqlite3 = await sqlite3InitModule();
    db = new sqlite3.oo1.DB(':memory:');
    repo.migrate(db);
    repo.addSubject(db, 'A');
  });
  const state = () => repo.getState(db);

  it('needs an exam ahead for the sprint', () => {
    expect(() => repo.setStudyPhase(db, 'post', [], TODAY)).toThrow();
    repo.updateProfile(db, { examDate: addDays(TODAY, -1) });
    expect(() => repo.setStudyPhase(db, 'post', [], TODAY)).toThrow();
    expect(state().profile.study_phase).toBe('pre');
  });

  it('writes the accepted emphases and keeps those before them to go back to', () => {
    const { id } = state().subjects[0];
    repo.updateProfile(db, { examDate: addDays(TODAY, 30) });
    repo.setStudyPhase(db, 'post', [{ id, emphasis: 1.5 }], TODAY);
    expect(state().subjects[0]).toMatchObject({ emphasis: 1.5, foundation_emphasis: 1 });
    expect(state().profile.study_phase).toBe('post');
    repo.setStudyPhase(db, 'pre', foundationEmphases(state().subjects), TODAY);
    expect(state().subjects[0]).toMatchObject({ emphasis: 1, foundation_emphasis: null, short_name: '', is_custom: 1, in_cycle: 1 });
  });

  it('is decided by the exam date on the first set-up', () => {
    repo.completeOnboarding(
      db,
      { fullName: 'Ana', targetArea: 'Tax', goal: 'Audit', level: 'advanced', examDate: addDays(TODAY, 30), dailyHours: 4, rampUp: false, subjects: [] },
      TODAY,
    );
    expect(state().profile.study_phase).toBe('post');
  });
});
