import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import { describe, expect, it } from 'vitest';
import * as repo from '../src/db/repository';

const sqlite3 = await sqlite3InitModule();
const fresh = () => {
  const db = new sqlite3.oo1.DB();
  repo.migrate(db);
  return db;
};

function filled() {
  const db = fresh();
  repo.addModule(db, 'Module I');
  repo.addSubject(db, 'Networks', repo.getState(db).modules[0].id);
  const [subject] = repo.getState(db).subjects;
  repo.updateSubjectProgress(db, subject.id, { studiedMinutes: 90 }, '2026-01-05');
  repo.updateCursor(db, { stoppedSubjectId: subject.id });
  repo.updateProfile(db, { fullName: 'Ana', birthDate: '2000-02-29' });
  repo.setReviewGaps(db, [2, 9]);
  repo.addQuestionTopic(db, { topic: 'T', priority: 'high', subjectId: subject.id, studyDate: '2026-01-05' });
  repo.addActivity(db, { date: '2026-01-06', subjectId: subject.id, topicId: repo.getState(db).questions[0].id, startTime: '09:30', seconds: 1800, mode: 'timer', notes: 'n' });
  return db;
}

/** As it comes out of the file. */
const backupOf = (db: ReturnType<typeof fresh>) => JSON.parse(JSON.stringify(repo.exportData(db)));

describe('backup', () => {
  it('restores everything into another database', () => {
    const source = filled();
    const target = fresh();
    repo.addSubject(target, 'Outra');
    repo.importData(target, backupOf(source));
    expect(repo.getState(target)).toEqual(repo.getState(source));
  });

  it('keeps the lesson and page records, which no screen shows, and the time typed as `CH estudada`', () => {
    const source = fresh();
    repo.addSubject(source, 'Networks');
    const { id } = repo.getState(source).subjects[0];
    const typed = { totalLessons: 30, currentLesson: 18, pageStart: 4, pageEnd: 9, questionStart: 1, questionEnd: 20, lastStudiedOn: '2026-01-05', studiedMinutes: 90 };
    repo.updateSubjectProgress(source, id, typed, '2026-01-05');

    // A backup from before activities existed, as the removed screens wrote it.
    const backup = backupOf(source);
    delete backup.tables.activities;
    const target = fresh();
    repo.importData(target, backup);

    expect(repo.getState(target).progress).toEqual(repo.getState(source).progress);
    expect(repo.getState(target).progress[0]).toMatchObject({ total_lessons: 30, current_lesson: 18, page_end: 9, studied_minutes: 90 });
    expect(repo.getState(target).studyLog).toEqual([{ subject_id: id, date: '2026-01-05', minutes: 90 }]);
  });

  it('accepts one made before there were activities', () => {
    const db = filled();
    const backup = backupOf(db);
    delete backup.tables.activities;
    repo.importData(db, backup);
    expect(repo.getState(db).activities).toEqual([]);
  });

  it.each([
    ['another file', () => ({ hello: 1 }), 'is not a Study Cycle backup'],
    ['a newer version', (b: any) => ({ ...b, version: 2 }), 'newer version'],
    ['an unknown column', (b: any) => (b.tables.subjects[0]['name) --'] = 1), 'newer version'],
    ['a missing table', (b: any) => delete b.tables.study_log, 'invalid data'],
    ['text in a number', (b: any) => (b.tables.daily_availability[0].net_hours = 'many'), 'invalid data'],
    ['a day that does not exist', (b: any) => (b.tables.study_log[0].date = '2026-99-99'), 'invalid data'],
    ['a broken reference', (b: any) => (b.tables.study_log[0].subject_id = 999), 'invalid data'],
    ['bad review gaps', (b: any) => (b.tables.cycle_config[0].review_gaps = 'x'), 'invalid data'],
  ])('refuses %s and changes nothing', (_, spoil, message) => {
    const db = filled();
    const before = repo.getState(db);
    const backup = backupOf(db);
    const spoiled = spoil(backup);
    const given = typeof spoiled === 'object' ? spoiled : backup;
    expect(() => repo.importData(db, given)).toThrow(message);
    expect(repo.getState(db)).toEqual(before);
  });
});
