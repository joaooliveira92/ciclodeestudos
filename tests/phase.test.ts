import sqlite3InitModule, { type Database } from '@sqlite.org/sqlite-wasm';
import { beforeEach, describe, expect, it } from 'vitest';
import { ROUND_COUNT, type Config, type Day, type QuestionTopic, type StudentProfile, type Subject } from '../src/db/types';
import * as repo from '../src/db/repository';
import { buildCycle } from '../src/domain/calc';
import { addDays } from '../src/domain/calendar';
import { emptyProgress } from '../src/domain/progress';
import { passCount } from '../src/domain/questions';
import { coveragePace, sprintSignals } from '../src/domain/sprint';
import { shortBlocks } from '../src/domain/calc';
import { dueReviews } from '../src/domain/today';
import {
  defaultPhase,
  foundationEmphases,
  mockDue,
  phaseDays,
  proposedPhase,
  reviewSchedule,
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

  it('schedules no review in the sprint, whatever the intervals', () => {
    const topic = {
      id: 1, topic: 'T', priority: null, subject_id: null, accuracy_target: null, parent_topic_id: null, sort_order: 0, is_custom: 1,
      rounds: Array.from({ length: ROUND_COUNT }, (_, i) => ({ date: i === 0 ? addDays(TODAY, -20) : null, total: null, correct: null })),
    };
    const gaps = (phase: 'pre' | 'post') => reviewSchedule(phase, [1, 7]);
    expect(dueReviews([topic], TODAY, gaps('pre'))).toHaveLength(1);
    expect(dueReviews([topic], TODAY, gaps('post'))).toEqual([]);
    expect([passCount([topic], gaps('pre')), passCount([topic], gaps('post'))]).toEqual([3, 1]);
  });
});

const YESTERDAY = addDays(TODAY, -1);

const topic = (id: number, subject_id: number, results: { date?: string | null; total?: number; correct?: number } = {}): QuestionTopic => ({
  id, topic: `T${id}`, priority: null, subject_id, accuracy_target: null, parent_topic_id: null, sort_order: 0, is_custom: 1,
  rounds: Array.from({ length: ROUND_COUNT }, (_, i) =>
    i === 0
      ? { date: results.date ?? null, total: results.total ?? null, correct: results.correct ?? null }
      : { date: null, total: null, correct: null },
  ),
});

const config = { scheduling_mode: 'proportional', cycle_divisor: 1, accuracy_target: 85, ideal_min_minutes: 30, target_subject_count: 9 } as Config;

const signals = (subjects: Subject[], questions: QuestionTopic[], lessons: [id: number, done: number, total: number][] = []) =>
  sprintSignals(
    {
      subjects, config, questions, activities: [], mockExams: [],
      progress: lessons.map(([id, current_lesson, total_lessons]) => ({ ...emptyProgress(id), current_lesson, total_lessons })),
    },
    TODAY,
  );

describe('the sprint’s signals', () => {
  it('give more to what is left to cover, and less to what is done', () => {
    const list = signals(
      [1, 2, 3, 4].map((id) => subject(id)),
      [topic(1, 1), topic(2, 1, { date: YESTERDAY }), topic(3, 2, { date: YESTERDAY }), topic(4, 3)],
      [[2, 10, 10]],
    );
    expect([...list.values()].map((s) => [s.factor, s.uncovered, s.maintenance])).toEqual([
      [1, 1, false],
      [0.5, 0, true],
      [1.5, 1, false],
      // Nothing says how far it got.
      [1, 0, false],
    ]);
  });

  it('do not call a subject finished on the topics alone, which may be part of the syllabus', () => {
    const covered = [topic(1, 1, { date: YESTERDAY })];
    const [signal] = signals([subject(1)], covered).values();
    expect(signal).toMatchObject({ factor: 1, maintenance: false });
    const [finished] = signals([subject(1)], covered, [[1, 4, 4]]).values();
    expect(finished).toMatchObject({ factor: 0.5, maintenance: true });
    const [unread] = signals([subject(1)], [topic(1, 1)], [[1, 4, 4]]).values();
    expect(unread.maintenance).toBe(false);
  });

  it('take the lessons left when they say more is left than the topics', () => {
    const [signal] = signals([subject(1)], [topic(1, 1, { date: YESTERDAY })], [[1, 1, 4]]).values();
    expect(signal).toMatchObject({ factor: 1.25, maintenance: false });
  });

  it('point out weak topics from recent results, and count only those up to yesterday', () => {
    const questions = [
      topic(1, 1, { date: YESTERDAY, total: 10, correct: 5 }),
      topic(2, 1, { date: addDays(TODAY, -31), total: 10, correct: 0 }),
      topic(3, 1, { date: TODAY, total: 10, correct: 0 }),
      topic(4, 1, { date: YESTERDAY, total: 9, correct: 0 }),
    ];
    const [signal] = signals([subject(1)], questions).values();
    expect(signal.weak.map((t) => t.id)).toEqual([1]);
    expect(signal.weakSubject).toBe(true);
    // The one first studied today is still to be covered until tomorrow.
    expect(signal.uncovered).toBe(1);
  });

  it('give a finished subject a short slot in its place, and share the rest by weight', () => {
    const subjects = [subject(1), subject(2), subject(3)];
    const questions = [topic(1, 1), topic(2, 2, { date: YESTERDAY }), topic(3, 3, { date: YESTERDAY, total: 10, correct: 5 }), topic(4, 3)];
    const list = signals(subjects, questions, [[2, 10, 10]]);
    const fixed = { scheduling_mode: 'fixed', base_block_minutes: 40, ideal_min_minutes: 50 } as Config;
    expect(buildCycle(week(1), fixed, subjects, null, 'post', list).items.map((i) => i.allocated)).toEqual([40, 20, 40]);
    const cycle = buildCycle(week(1), config, subjects, null, 'post', list);
    // 420 minutes: the finished one takes the shortest block, the others share 390 by 1.5 and 1.3.
    expect(cycle.items.map((i) => i.subject.id)).toEqual([1, 2, 3]);
    expect(cycle.items.map((i) => i.allocated)).toEqual([209, 30, 181]);
    expect(cycle.totals!.delta).toBe(0);
    expect(shortBlocks(cycle.items, cycle.base, config)).toBeNull();
  });

  it('give a weak finished subject a little longer, and no slot more than half its share', () => {
    const subjects = [subject(1), subject(2)];
    const questions = [topic(1, 1, { date: YESTERDAY, total: 10, correct: 5 }), topic(2, 2, { date: YESTERDAY })];
    const list = signals(subjects, questions, [[1, 10, 10], [2, 10, 10]]);
    const minutes = (hours: number) => buildCycle(week(hours), config, subjects, null, 'post', list).items.map((i) => i.allocated);
    expect(minutes(1)).toEqual([39, 30]);
    // 84 minutes in all, so a fair share is 42 and half of it is under the shortest block.
    expect(minutes(0.2)).toEqual([27, 21]);
  });

  it('say what covering the rest before the final review takes', () => {
    const questions = [topic(1, 1), topic(2, 1), topic(3, 1), topic(4, 1, { date: addDays(TODAY, -7) })];
    const pace = (exam_date: string | null) =>
      coveragePace({ subjects: [subject(1)], questions, activities: [], profile: { exam_date } as StudentProfile }, TODAY);
    expect(pace(addDays(TODAY, 28))).toEqual({ uncovered: 3, needed: 2, done: 0.3 });
    expect(pace(addDays(TODAY, 10))).toEqual({ uncovered: 3, needed: null, done: 0.3 });
    expect(pace(null)).toBeNull();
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

  it('takes the queued subjects in, as the notice is out', () => {
    repo.setPlan(db, true, TODAY);
    repo.addSubject(db, 'B');
    expect(state().subjects[1].activated_on).toBeNull();
    repo.updateProfile(db, { examDate: addDays(TODAY, 30) });
    repo.setStudyPhase(db, 'post', [], TODAY);
    expect(state().subjects.map((s) => s.activated_on)).toEqual([TODAY, TODAY]);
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
