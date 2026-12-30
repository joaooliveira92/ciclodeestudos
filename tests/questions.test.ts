import sqlite3InitModule, { type Database } from '@sqlite.org/sqlite-wasm';
import { beforeEach, describe, expect, it } from 'vitest';
import * as repo from '../src/db/repository';
import type { QuestionTopicInput, Round } from '../src/db/types';
import { accuracyTone, dueDates, formatAccuracy, roundStatus, summarize, targetFor, topicStatus } from '../src/domain/questions';

const sqlite3 = await sqlite3InitModule();
let db: Database;

const input: QuestionTopicInput = { topic: 'ITIL v4', priority: 'alta', subjectId: null, studyDate: '2025-03-07' };
const empty: Round = { date: null, total: null, correct: null };
const stored = () => repo.getState(db).questions;

beforeEach(() => {
  db = new sqlite3.oo1.DB();
  repo.migrate(db);
});

describe('question ledger', () => {
  it('adds, edits, records rounds and deletes', () => {
    repo.addQuestionTopic(db, input);
    const { id } = stored()[0];
    repo.setQuestionRound(db, id, 0, { date: '2025-03-07', total: 100, correct: 81 });
    repo.setQuestionRound(db, id, 1, { date: null, total: 10, correct: 9 });
    repo.updateQuestionTopic(db, id, { priority: null, studyDate: '2025-03-08' });
    expect(stored()[0]).toMatchObject({ priority: null, topic: 'ITIL v4' });
    expect(stored()[0].rounds.slice(0, 2)).toEqual([
      { date: '2025-03-08', total: 100, correct: 81 },
      { date: null, total: 10, correct: 9 },
    ]);
    repo.deleteQuestionTopic(db, id);
    expect(stored()).toEqual([]);
    expect(db.exec({ sql: 'SELECT * FROM question_rounds', returnValue: 'resultRows' })).toEqual([]);
  });

  it('never stores more hits than questions, or half a result', () => {
    repo.addQuestionTopic(db, input);
    const { id } = stored()[0];
    expect(() => repo.setQuestionRound(db, id, 1, { date: null, total: 1, correct: 2 })).toThrow();
    expect(() => repo.setQuestionRound(db, id, 1, { date: null, total: 1, correct: null })).toThrow();
  });

  it('follows the cycle subject, and survives its removal', () => {
    repo.addSubject(db, 'Redes');
    const subjectId = repo.getState(db).subjects[0].id;
    repo.addQuestionTopic(db, { ...input, subjectId });
    expect(stored()[0].subject_id).toBe(subjectId);
    repo.deleteSubject(db, subjectId);
    expect(stored()).toMatchObject([{ topic: 'ITIL v4', subject_id: null }]);
    repo.resetDefaults(db);
    expect(stored()).toEqual([]);
  });

  it('carries the totals of the first ledger into the first study', () => {
    db = new sqlite3.oo1.DB();
    db.exec(`
      CREATE TABLE question_topics (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        topic TEXT NOT NULL CHECK (trim(topic) <> ''),
        priority TEXT CHECK (priority IS NULL OR priority IN ('alta', 'media', 'baixa')),
        target INTEGER CHECK (target IS NULL OR target >= 0),
        area TEXT NOT NULL DEFAULT '',
        questions_total INTEGER NOT NULL DEFAULT 0 CHECK (questions_total >= 0),
        questions_correct INTEGER NOT NULL DEFAULT 0 CHECK (questions_correct BETWEEN 0 AND questions_total)
      );
      INSERT INTO question_topics (topic, questions_total, questions_correct) VALUES ('Redes', 10, 7);
    `);
    repo.migrate(db);
    repo.migrate(db);
    expect(stored()[0].rounds[0]).toEqual({ date: null, total: 10, correct: 7 });
    repo.addQuestionTopic(db, input);
    expect(stored()).toHaveLength(2);
  });
});

describe('review schedule', () => {
  const rounds = (date: string | null) => [{ ...empty, date }, empty, empty, empty, empty];

  it('counts each review from the one before, honouring dates set by hand', () => {
    expect(dueDates(rounds('2025-03-07'))).toEqual(['2025-03-07', '2025-03-08', '2025-03-15', '2025-04-14', '2025-05-24']);
    const moved = rounds('2025-03-07');
    moved[1] = { ...empty, date: '2025-11-12' };
    expect(dueDates(moved).slice(1, 3)).toEqual(['2025-11-12', '2025-11-19']);
    expect(dueDates(rounds(null))).toEqual([null, null, null, null, null]);
  });

  it('tells late, today, upcoming and done apart', () => {
    expect(roundStatus(empty, '2025-03-07', '2025-03-08')).toBe('late');
    expect(roundStatus(empty, '2025-03-08', '2025-03-08')).toBe('today');
    expect(roundStatus(empty, '2025-03-09', '2025-03-08')).toBe('upcoming');
    expect(roundStatus({ date: null, total: 5, correct: 5 }, '2025-03-07', '2025-03-08')).toBe('done');
    expect(topicStatus({ id: 1, topic: 'ITIL v4', priority: 'alta' as const, subject_id: null, rounds: rounds('2025-03-07') }, '2025-03-08')).toBe('today');
  });

  it('sums every pass, in pt-BR and in the spreadsheet colours', () => {
    const topic = { id: 1, topic: 'ITIL v4', priority: 'alta' as const, subject_id: null, rounds: rounds('2025-03-07') };
    topic.rounds[0] = { date: '2025-03-07', total: 3190, correct: 2476 };
    topic.rounds[1] = { date: null, total: 569, correct: 465 };
    const totals = summarize([topic], '2025-03-08');
    expect(totals).toMatchObject({ topics: 1, studied: 1, total: 3759, correct: 2941, late: 0 });
    expect(formatAccuracy(totals.accuracy, 2)).toBe('78,24%');
    expect([0.857, 0.85, 0.7, 0.676].map(accuracyTone)).toEqual(['text-ok', 'text-caution', 'text-caution', 'text-danger']);
    expect([targetFor('alta'), targetFor('media'), targetFor(null)]).toEqual([100, 50, 30]);
  });
});
