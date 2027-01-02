/** The invariant the write path rests on: the UI, patched answer by answer, equals the database. */
import sqlite3InitModule, { type Database } from '@sqlite.org/sqlite-wasm';
import { describe, expect, it } from 'vitest';
import { applyPatch } from '../src/db/patch';
import * as repo from '../src/db/repository';
import type { CatalogOp, AppState, Backup, Deleted, StatePatch } from '../src/db/types';
import { createSync } from '../src/state/sync';
import { random } from './random';

const sqlite3 = await sqlite3InitModule();
const fresh = () => {
  const db = new sqlite3.oo1.DB();
  repo.migrate(db);
  return db;
};

/** Lets every continuation of an answered request run. */
const settle = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

type Method = keyof typeof repo.WRITES;
const write = (db: Database, method: Method, args: unknown[]) =>
  (repo.WRITES[method] as (db: Database, ...a: unknown[]) => StatePatch)(db, ...args);

const timing = () => ({ startTime: '08:00', seconds: 60 * (1 + Math.floor(Math.random() * 90)), mode: 'manual' as const, notes: '' });

/** Arguments for every write, aimed mostly at rows that exist. */
function argumentsFor(method: Method, s: AppState, next: (n: number) => number, removed: Deleted[], backup: Backup): unknown[] {
  const pick = <T>(list: T[], otherwise: T) => (list.length && next(8) ? list[next(list.length)] : otherwise);
  const subject = () => pick(s.subjects.map((x) => x.id), 999);
  const orNone = <T>(value: T) => (next(4) ? value : null);
  const module = () => pick(s.modules.map((x) => x.id), 999);
  const topic = () => pick(s.questions.map((x) => x.id), 999);
  const input = () => ({ topic: `t${next(9)}`, priority: orNone('high'), subjectId: orNone(subject()), studyDate: orNone('2026-01-05') });
  const mock = () => ({
    date: `2026-01-0${1 + next(9)}`,
    title: `s${next(9)}`,
    total: 20,
    correct: 10,
    score: orNone(next(100)),
    notes: '',
    results: next(3) ? [{ subjectId: orNone(subject()), total: 5, correct: 3 }] : [],
  });
  const all: { [M in Method]: () => unknown[] } = {
    updateDay: () => [next(7), next(10)],
    updateConfig: () => [{ target_subject_count: orNone(1 + next(9)) }],
    setReviewGaps: () => [[1 + next(9), 1 + next(40)]],
    setAccuracyTarget: () => [40 + next(70)],
    setScheduling: () => [['proportional', 'fixed', 'anchored'][next(3)], orNone(1 + next(90))],
    addSubject: () => [`s${next(9)}`, orNone(module())],
    updateSubject: () => [subject(), { name: `n${next(9)}`, module_id: orNone(module()), points: orNone(next(20)) }],
    setEmphases: () => [[{ id: subject(), emphasis: 0.5 + next(16) / 10 }]],
    moveSubject: () => [subject(), next(5)],
    deleteSubject: () => [subject()],
    addModule: () => [`m${next(9)}`],
    renameModule: () => [module(), `r${next(9)}`],
    setModuleColor: () => [module(), orNone(1 + next(8))],
    deleteModule: () => [module()],
    setStudyPhase: () => [next(2) ? 'post' : 'pre', [{ id: subject(), emphasis: 0.5 + next(16) / 10 }], '2026-01-01'],
    setPlan: () => [next(3) > 0, '2026-01-01'],
    activateSubject: () => [subject(), '2026-02-01', next(2) === 1],
    queueSubject: () => [subject(), '2026-02-15'],
    resetDefaults: () => [],
    editCatalog: () => {
      const { areas, subjects, topics } = s.catalog;
      const area = () => pick(areas.map((a) => a.id), 999);
      // Mostly subjects that have something recorded.
      const any = () => (next(2) ? subject() : pick(subjects.map((x) => x.id), 999));
      const own = topics.filter((t) => s.subjects.some((x) => x.id === t.subject_id));
      const anyTopic = () => pick((next(2) && own.length ? own : topics).map((t) => t.id), 999);
      const ops: CatalogOp[] = [
        { type: 'addArea', name: `a${next(9)}` },
        { type: 'updateArea', id: area(), name: `a${next(9)}` },
        { type: 'moveArea', id: area(), to: next(5) },
        { type: 'duplicateArea', id: area() },
        { type: 'deleteArea', id: area(), ...[{}, { cascade: true }, { moveTo: area() }][next(3)] },
        { type: 'createSubject', name: `c${next(20)}`, areaIds: [area()] },
        { type: 'updateSubject', id: any(), name: `u${next(20)}` },
        { type: 'link', areaId: area(), subjectId: any() },
        { type: 'unlink', areaId: area(), subjectId: any() },
        { type: 'setWeight', areaId: area(), subjectId: any(), weight: 1 + next(4) },
        { type: 'moveLink', areaId: area(), subjectId: any(), to: next(5) },
        { type: 'deleteSubject', id: any(), moveTo: next(2) ? any() : undefined },
        { type: 'addTopic', subjectId: any(), title: `x${next(20)}`, parentId: orNone(anyTopic()) },
        { type: 'renameTopic', id: anyTopic(), title: `x${next(20)}` },
        { type: 'moveTopic', id: anyTopic(), to: next(4) },
        { type: 'transferTopic', id: anyTopic(), subjectId: any() },
        { type: 'deleteTopic', id: anyTopic(), moveTo: next(2) ? anyTopic() : undefined },
        { type: 'useInCycle', subjectIds: [any()], areaId: orNone(area()) },
        { type: 'restoreCatalog' },
      ];
      // Rarely the last, which is slow.
      return [ops[next(ops.length - (next(30) ? 1 : 0))]];
    },
    updateProfile: () => [{ fullName: `p${next(9)}` }],
    completeOnboarding: () => [
      { fullName: `p${next(9)}`, targetArea: 'Tax', goal: 'Exam', level: 'beginner', examDate: orNone('2026-06-01'), dailyHours: next(9), rampUp: next(2) === 1, subjects: [`s${next(9)}`, `s${next(9)}`], scheduling: next(2) ? { mode: 'fixed', blockMinutes: 1 + next(90) } : undefined },
      '2026-01-01',
    ],
    advanceRampUp: () => [`2026-0${1 + next(9)}-15`],
    updateSubjectProgress: () => [subject(), { currentLesson: next(20), studiedMinutes: next(200) }, `2026-01-0${1 + next(9)}`],
    updateCursor: () => [{ stoppedSubjectId: orNone(subject()), elapsedMinutes: next(90) }],
    advanceCursorBlock: () => ['2026-02-01'],
    addQuestionTopic: () => [input()],
    updateQuestionTopic: () => [topic(), next(2) ? input() : { priority: orNone('low') }],
    setQuestionRound: () => [topic(), next(11), { date: orNone('2026-03-01'), total: 9, correct: next(10) }],
    deleteQuestionTopic: () => [topic()],
    addActivity: () => {
      const content = pick(s.questions.filter((t) => t.subject_id !== null), undefined);
      return [{ date: `2026-01-0${1 + next(9)}`, subjectId: content && next(2) ? content.subject_id : subject(), topicId: content && next(2) ? content.id : null, ...timing() }];
    },
    updateActivity: () => [
      pick(s.activities.map((a) => a.id), 999),
      { date: `2026-01-0${1 + next(9)}`, subjectId: subject(), topicId: null, ...timing() },
    ],
    deleteActivity: () => [pick(s.activities.map((a) => a.id), 999)],
    addMockExam: () => [mock()],
    updateMockExam: () => [pick(s.mockExams.map((e) => e.id), 999), mock()],
    deleteMockExam: () => [pick(s.mockExams.map((e) => e.id), 999)],
    importData: () => [backup],
    // Any earlier delete, as the screen may undo them in any order; with none there is nothing to do.
    restore: () => [removed.length ? removed.splice(next(removed.length), 1)[0] : { kind: 'module', module: { id: 999, name: '', sort_order: 0 }, subjectIds: [] }],
  };
  return all[method]();
}

const METHODS = Object.keys(repo.WRITES) as Method[];

describe('patches', () => {
  it('match a full read after any sequence of writes, and leave no dangling reference', () => {
    const tried = new Set<Method>();
    for (let seed = 1; seed <= 60; seed++) {
      const next = random(seed);
      const db = fresh();
      // Two areas of the default catalog are plenty, and reading all of it after each write is slow.
      // The student's own rows have no area and stay.
      const trim = () =>
        db.exec(`
          DELETE FROM exam_areas WHERE is_custom = 0 AND id NOT IN (SELECT id FROM exam_areas ORDER BY id LIMIT 2);
          DELETE FROM topics WHERE is_custom = 0 AND subject_id NOT IN (SELECT subject_id FROM area_subjects);
          DELETE FROM subjects WHERE is_custom = 0 AND in_cycle IS NULL AND id NOT IN (SELECT subject_id FROM area_subjects);
        `);
      trim();
      let shown = repo.getState(db);
      const removed: Deleted[] = [];
      let backup = repo.exportData(db);
      for (let step = 0; step < 150; step++) {
        const method = METHODS[next(METHODS.length)];
        // A reset wipes everything; rarely, or the other writes never see much data.
        if (method === 'resetDefaults' && next(20)) continue;
        try {
          const patch = write(db, method, argumentsFor(method, shown, next, removed, backup));
          if (!next(10)) backup = repo.exportData(db);
          if (patch.deleted) removed.push(patch.deleted);
          // As the screen does: what a reset wiped is not offered back.
          if (method === 'resetDefaults') removed.length = 0;
          shown = applyPatch(shown, patch);
          tried.add(method);
        } catch {
          // Refused by a constraint: the transaction must have left nothing behind.
        }
        expect(shown, `seed ${seed}, step ${step}, ${method}`).toEqual(repo.getState(db));
        expect(shown.subjects.map((s) => s.sort_order)).toEqual(shown.subjects.map((_, i) => i));
        // A reset or a restore writes the whole catalog back.
        if (shown.catalog.areas.length > 10) {
          trim();
          shown = repo.getState(db);
          // What was deleted before may name rows the trim just removed.
          removed.length = 0;
        }
      }
      expect(db.exec({ sql: 'PRAGMA foreign_key_check', returnValue: 'resultRows' })).toEqual([]);
      db.close();
    }
    expect(tried.size).toBe(METHODS.length);
    // Each of the 60 databases is seeded with the whole default catalog, and some writes seed it again.
  }, 240_000);
});

/**
 * Every order of sending up to four writes and answering them, over the code the app runs. Requests
 * are answered in the order sent; each write may succeed or fail. The store is a plain object:
 * this is about the order of answers, and the test above covers SQLite.
 */
describe('write reconciliation', () => {
  /** An hour change (echoed at once), a topic written and a topic removed. */
  const KINDS = ['day', 'topic', 'remove'] as const;
  type Kind = (typeof KINDS)[number];
  type Choice = Kind | 'ok' | 'fail';

  const initial = (() => {
    const db = fresh();
    const state = repo.getState(db);
    db.close();
    return state;
  })();

  async function replay(choices: Choice[]) {
    let stored: AppState = initial;
    let shown: AppState | null = initial;
    let pending = 0;
    const queue: { reload: boolean; patch: StatePatch; answer: (value: any, error?: Error) => void }[] = [];
    const ask = <T>(reload: boolean, patch: StatePatch) =>
      new Promise<T>((resolve, reject) => queue.push({ reload, patch, answer: (v, e) => (e ? reject(e) : resolve(v)) }));
    const run = createSync({
      setState: (update) => (shown = update(shown)),
      setPending: (n) => (pending = n),
      setError: () => {},
      reload: () => ask<AppState>(true, {}),
    });
    let sent = 0;
    for (const choice of choices) {
      if (choice === 'ok' || choice === 'fail') {
        const { reload, patch, answer } = queue.shift()!;
        if (reload) answer(stored);
        else if (choice === 'fail') answer(undefined, new Error('refused'));
        else {
          stored = applyPatch(stored, patch);
          answer(patch);
        }
      } else {
        const n = ++sent;
        const days = (s: AppState) => s.days.map((d) => (d.day_index === 0 ? { ...d, net_hours: n } : d));
        const topic = { id: 1 + (n % 2), topic: `t${n}`, priority: null, subject_id: null, accuracy_target: null, parent_topic_id: null, sort_order: 0, is_custom: 1, rounds: [] };
        const patch: StatePatch =
          choice === 'day' ? { days: days(initial) } : choice === 'topic' ? { topic } : { removedTopicId: 1 };
        void run(choice === 'day' ? (s) => ({ ...s, days: days(s) }) : null, () => ask<StatePatch>(false, patch));
      }
      await settle();
    }
    return { shown, stored, pending, waiting: queue.map((q) => q.reload), sent };
  }

  it('always ends showing what is stored', async () => {
    let finished = 0;
    const explore = async (choices: Choice[]): Promise<void> => {
      const { shown, stored, pending, waiting, sent } = await replay(choices);
      if (waiting.length === 0 && choices.length > 0) {
        expect(shown, choices.join(' ')).toEqual(stored);
        expect(pending).toBe(0);
        finished++;
      }
      const options: Choice[] = sent < 4 ? [...KINDS] : [];
      if (waiting.length) options.push('ok');
      if (waiting[0] === false) options.push('fail');
      for (const option of options) await explore([...choices, option]);
    };
    await explore([]);
    console.log(`${finished} complete orderings checked`);
  }, 300_000);

  it('an error outlasts later successes, until the student writes again', async () => {
    let error: string | null = null;
    const answers: { resolve: (patch: StatePatch) => void; reject: (error: Error) => void }[] = [];
    const run = createSync({ setState: () => {}, setPending: () => {}, setError: (e) => (error = e), reload: async () => initial });
    const send = () => new Promise<StatePatch>((resolve, reject) => answers.push({ resolve, reject }));
    const writes = [run(null, send), run(null, send)];
    answers[0].reject(new Error('refused'));
    answers[1].resolve({});
    await Promise.all(writes);
    expect(error).toBe('refused');
    void run(null, send);
    expect(error).toBeNull();
  });
});
