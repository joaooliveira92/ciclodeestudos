import sqlite3InitModule, { type Database } from '@sqlite.org/sqlite-wasm';
import { beforeEach, describe, expect, it } from 'vitest';
import * as repo from '../src/db/repository';
import type { QuestionTopicInput } from '../src/db/types';
import { formatAccuracy, summarize } from '../src/domain/questions';

const sqlite3 = await sqlite3InitModule();
let db: Database;

const input: QuestionTopicInput = {
  topic: 'ITIL v4',
  priority: 'alta',
  target: 100,
  area: 'GT',
  questions_total: 100,
  questions_correct: 81,
};
const stored = () => repo.getState(db).questions;

beforeEach(() => {
  db = new sqlite3.oo1.DB();
  repo.migrate(db);
});

describe('question ledger', () => {
  it('adds, edits, accumulates sessions and deletes', () => {
    repo.addQuestionTopic(db, input);
    const { id } = stored()[0];
    repo.updateQuestionTopic(db, id, { priority: null });
    repo.addQuestionResults(db, id, 10, 1);
    expect(stored()).toEqual([{ ...input, id, priority: null, questions_total: 110, questions_correct: 82 }]);
    repo.deleteQuestionTopic(db, id);
    expect(stored()).toEqual([]);
  });

  it('never stores more hits than questions', () => {
    repo.addQuestionTopic(db, input);
    const { id } = stored()[0];
    expect(() => repo.updateQuestionTopic(db, id, { questions_correct: 101 })).toThrow();
    expect(() => repo.addQuestionResults(db, id, 1, 2)).toThrow();
    expect(stored()[0]).toMatchObject({ questions_total: 100, questions_correct: 81 });
  });

  it('is cleared by restoring the defaults', () => {
    repo.addQuestionTopic(db, input);
    repo.resetDefaults(db);
    expect(stored()).toEqual([]);
  });

  it('summarizes by question, in pt-BR', () => {
    const rows = [
      { ...input, id: 1, questions_total: 3759, questions_correct: 2941 },
      { ...input, id: 2, questions_total: 0, questions_correct: 0 },
    ];
    const totals = summarize(rows);
    expect(totals).toMatchObject({ topics: 2, studied: 1, total: 3759, correct: 2941 });
    expect(formatAccuracy(totals.accuracy, 2)).toBe('78,24%');
    expect(formatAccuracy(summarize([]).accuracy)).toBe('—');
  });
});
