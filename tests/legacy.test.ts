import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import { describe, expect, it } from 'vitest';
import * as repo from '../src/db/repository';
import legacy from '../src/locales/pt-BR/legacy';

const sqlite3 = await sqlite3InitModule();
const [oldHigh, , oldLow] = Object.keys(legacy.priorities);

const fresh = () => {
  const db = new sqlite3.oo1.DB();
  repo.migrate(db);
  return db;
};

function withTopic(priority: 'high' | 'low') {
  const db = fresh();
  repo.addSubject(db, 'Networks');
  const [subject] = repo.getState(db).subjects;
  repo.addQuestionTopic(db, { topic: 'T', priority, subjectId: subject.id, studyDate: '2026-01-05' });
  return db;
}

describe('data saved before the priorities were renamed', () => {
  it('upgrades the table without losing the passes of its topics', () => {
    const db = withTopic('high');
    const before = repo.getState(db).questions;
    // The table as it was created then.
    const names = Object.keys(legacy.priorities).map((p) => `'${p}'`).join(', ');
    db.exec(`
      PRAGMA foreign_keys = OFF;
      CREATE TABLE old (id INTEGER PRIMARY KEY AUTOINCREMENT, topic TEXT NOT NULL CHECK (trim(topic) <> ''),
        priority TEXT CHECK (priority IS NULL OR priority IN (${names})),
        subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
        accuracy_target INTEGER CHECK (accuracy_target BETWEEN 50 AND 100));
      INSERT INTO old SELECT id, title, '${oldHigh}', subject_id, accuracy_target FROM topics;
      DROP TABLE topics;
      ALTER TABLE old RENAME TO question_topics;
    `);

    repo.migrate(db);
    repo.migrate(db);

    expect(repo.getState(db).questions).toEqual(before);
    expect(() => repo.addQuestionTopic(db, { topic: 'U', priority: 'low', subjectId: null, studyDate: null })).not.toThrow();
  });

  it('restores a backup written then', () => {
    const source = withTopic('low');
    const backup = JSON.parse(JSON.stringify(repo.exportData(source)));
    // As written then: the ledger under its old name, and no catalog.
    const { topics, exam_areas: _, area_subjects: __, ...tables } = backup.tables;
    backup.tables = { ...tables, question_topics: topics.map(({ title, ...row }: { title: string }) => ({ ...row, topic: title })) };
    backup.tables.question_topics.find((row: { topic: string }) => row.topic === 'T').priority = oldLow;
    const target = fresh();
    repo.importData(target, backup);
    expect(repo.getState(target).questions[0].priority).toBe('low');
  });
});
