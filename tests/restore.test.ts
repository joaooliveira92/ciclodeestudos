import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import { describe, expect, it } from 'vitest';
import * as repo from '../src/db/repository';

const sqlite3 = await sqlite3InitModule();

/** Three subjects in a module; the middle one has progress, history, a topic and the cursor. */
function filled() {
  const db = new sqlite3.oo1.DB();
  repo.migrate(db);
  repo.addModule(db, 'Módulo I');
  const [module] = repo.getState(db).modules;
  ['A', 'B', 'C'].forEach((name) => repo.addSubject(db, name, module.id));
  const [, b, c] = repo.getState(db).subjects;
  repo.updateSubjectProgress(db, b.id, { currentLesson: 3, studiedMinutes: 90 }, '2026-01-05');
  repo.updateCursor(db, { stoppedSubjectId: b.id, nextSubjectId: c.id });
  const topic = repo.addQuestionTopic(db, { topic: 'T', priority: 'alta', subjectId: b.id, studyDate: '2026-01-05' });
  repo.setQuestionRound(db, topic, 1, { date: '2026-01-06', total: 10, correct: 7 });
  repo.addActivity(db, { date: '2026-01-07', subjectId: b.id, topicId: topic, startTime: '09:30', seconds: 1500, mode: 'timer', notes: 'n' });
  repo.addMockExam(db, { date: '2026-01-08', title: 'S1', total: 20, correct: 12, score: 8.5, notes: '', results: [{ subjectId: b.id, total: 10, correct: 7 }] });
  return { db, module, b, topic };
}

describe('restore', () => {
  it.each([
    ['a subject', (s: ReturnType<typeof filled>) => repo.deleteSubject(s.db, s.b.id)],
    ['a module', (s: ReturnType<typeof filled>) => repo.deleteModule(s.db, s.module.id)],
    ['a topic', (s: ReturnType<typeof filled>) => repo.deleteQuestionTopic(s.db, s.topic)],
    ['an activity', (s: ReturnType<typeof filled>) => repo.deleteActivity(s.db, repo.getState(s.db).activities[0].id)],
    ['a mock exam', (s: ReturnType<typeof filled>) => repo.deleteMockExam(s.db, repo.getState(s.db).mockExams[0].id)],
  ])('brings %s back exactly', (_, remove) => {
    const setup = filled();
    const before = repo.getState(setup.db);
    const deleted = remove(setup)!;
    expect(repo.getState(setup.db)).not.toEqual(before);
    repo.restore(setup.db, deleted);
    expect(repo.getState(setup.db)).toEqual(before);
  });

  it('keeps what was chosen since the delete', () => {
    const { db, b } = filled();
    const deleted = repo.deleteSubject(db, b.id)!;
    const [a] = repo.getState(db).subjects;
    repo.updateCursor(db, { stoppedSubjectId: a.id });
    repo.restore(db, deleted);
    expect(repo.getState(db).cursor.stopped_subject_id).toBe(a.id);
  });

  it('refuses a name taken since, changing nothing', () => {
    const { db, b } = filled();
    const deleted = repo.deleteSubject(db, b.id)!;
    repo.addSubject(db, 'b');
    const before = repo.getState(db);
    expect(() => repo.restore(db, deleted)).toThrow('Já existe');
    expect(repo.getState(db)).toEqual(before);
  });

  it('leaves a topic without subject if that one is gone', () => {
    const { db, b, topic } = filled();
    const deleted = repo.deleteQuestionTopic(db, topic)!;
    repo.deleteSubject(db, b.id);
    repo.restore(db, deleted);
    expect(repo.getState(db).questions[0]).toMatchObject({ id: topic, subject_id: null });
  });
});
