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
  repo.addModule(db, 'Módulo I');
  repo.addSubject(db, 'Redes', repo.getState(db).modules[0].id);
  const [subject] = repo.getState(db).subjects;
  repo.updateSubjectProgress(db, subject.id, { studiedMinutes: 90 }, '2026-01-05');
  repo.updateCursor(db, { stoppedSubjectId: subject.id });
  repo.updateProfile(db, { fullName: 'Ana', birthDate: '2000-02-29' });
  repo.setReviewGaps(db, [2, 9]);
  repo.addQuestionTopic(db, { topic: 'T', priority: 'alta', subjectId: subject.id, studyDate: '2026-01-05' });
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

  it('accepts one made before there were activities', () => {
    const db = filled();
    const backup = backupOf(db);
    delete backup.tables.activities;
    repo.importData(db, backup);
    expect(repo.getState(db).activities).toEqual([]);
  });

  it.each([
    ['another file', () => ({ hello: 1 }), 'não é um backup'],
    ['a newer version', (b: any) => ({ ...b, version: 2 }), 'versão mais nova'],
    ['an unknown column', (b: any) => (b.tables.subjects[0]['name) --'] = 1), 'versão mais nova'],
    ['a missing table', (b: any) => delete b.tables.study_log, 'inválidos'],
    ['text in a number', (b: any) => (b.tables.daily_availability[0].net_hours = 'muito'), 'inválidos'],
    ['a day that does not exist', (b: any) => (b.tables.study_log[0].date = '2026-99-99'), 'inválidos'],
    ['a broken reference', (b: any) => (b.tables.study_log[0].subject_id = 999), 'inválidos'],
    ['bad review gaps', (b: any) => (b.tables.cycle_config[0].review_gaps = 'x'), 'inválidos'],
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
