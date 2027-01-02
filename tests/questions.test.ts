import sqlite3InitModule, { type Database } from '@sqlite.org/sqlite-wasm';
import { beforeEach, describe, expect, it } from 'vitest';
import * as repo from '../src/db/repository';
import { DEFAULT_REVIEW_GAPS as GAPS, type QuestionTopicInput, type Round } from '../src/db/types';
import { accuracyTone, checkRound, dueDates, formatAccuracy, openDates, passCount, roundStatus, summarize, targetFor, thinScore, topicStatus } from '../src/domain/questions';

const sqlite3 = await sqlite3InitModule();
let db: Database;

const input: QuestionTopicInput = { topic: 'ITIL v4', priority: 'high', subjectId: null, studyDate: '2025-03-07' };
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
    for (const [total, correct] of [[10, 2.5], [2.5, 1], [10, -1]]) {
      expect(() => repo.setQuestionRound(db, id, 1, { date: null, total, correct })).toThrow('whole numbers');
    }
  });

  it('follows the cycle subject, and survives its removal', () => {
    repo.addSubject(db, 'Networks');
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
        priority TEXT CHECK (priority IS NULL OR priority IN ('high', 'medium', 'low')),
        target INTEGER CHECK (target IS NULL OR target >= 0),
        area TEXT NOT NULL DEFAULT '',
        questions_total INTEGER NOT NULL DEFAULT 0 CHECK (questions_total >= 0),
        questions_correct INTEGER NOT NULL DEFAULT 0 CHECK (questions_correct BETWEEN 0 AND questions_total)
      );
      INSERT INTO question_topics (topic, questions_total, questions_correct) VALUES ('Networks', 10, 7);
    `);
    repo.migrate(db);
    repo.migrate(db);
    expect(stored()[0].rounds[0]).toEqual({ date: null, total: 10, correct: 7 });
    repo.addQuestionTopic(db, input);
    expect(stored()).toHaveLength(2);
  });
});

describe('review schedule', () => {
  const rounds = (date: string | null) => [{ ...empty, date }, ...Array<Round>(10).fill(empty)];

  it('counts each review from the one before, honouring dates set by hand', () => {
    expect(dueDates(rounds('2025-03-07'), GAPS).slice(0, 5)).toEqual(['2025-03-07', '2025-03-08', '2025-03-15', '2025-04-14', '2025-05-24']);
    const moved = rounds('2025-03-07');
    moved[1] = { ...empty, date: '2025-11-12' };
    expect(dueDates(moved, GAPS).slice(1, 3)).toEqual(['2025-11-12', '2025-11-19']);
    expect(dueDates(rounds(null), GAPS).every((d) => d === null)).toBe(true);
  });

  it('follows the schedule of the settings, keeping results from a longer one', () => {
    const studied = rounds('2025-03-07');
    expect(dueDates(studied, [3, 6, 12]).slice(0, 5)).toEqual(['2025-03-07', '2025-03-10', '2025-03-16', '2025-03-28', null]);
    studied[4] = { date: '2025-05-01', total: 10, correct: 8 };
    const topic = { id: 1, topic: 'ITIL v4', priority: null, subject_id: null, accuracy_target: null, parent_topic_id: null, sort_order: 0, is_custom: 1, rounds: studied };
    expect(passCount([topic], [3, 6, 12])).toBe(5);
    expect(passCount([topic], [2, 5, 20, 30, 40, 50])).toBe(7);
    expect(dueDates(studied, [3])[4]).toBe('2025-05-01');
    expect(checkRound(studied, 1, { date: null, total: 1, correct: 1 }, '2025-03-20', [3])).toMatchObject({ round: { date: '2025-03-10' } });
  });

  it('stores the schedule, restores the default and makes room for more reviews', () => {
    db = new sqlite3.oo1.DB();
    db.exec(`
      CREATE TABLE question_topics (id INTEGER PRIMARY KEY AUTOINCREMENT, topic TEXT NOT NULL, priority TEXT, subject_id INTEGER);
      CREATE TABLE question_rounds (
        topic_id INTEGER NOT NULL REFERENCES question_topics(id) ON DELETE CASCADE,
        round INTEGER NOT NULL CHECK (round BETWEEN 0 AND 4),
        date TEXT, total INTEGER, correct INTEGER, PRIMARY KEY (topic_id, round)
      );
      INSERT INTO question_topics (topic) VALUES ('Networks');
      INSERT INTO question_rounds VALUES (1, 4, '2025-01-01', 10, 7);
    `);
    repo.migrate(db);
    repo.migrate(db);
    repo.setQuestionRound(db, 1, 10, { date: '2025-02-01', total: 5, correct: 5 });
    expect(stored()[0].rounds[4]).toEqual({ date: '2025-01-01', total: 10, correct: 7 });
    expect(stored()[0].rounds[10].total).toBe(5);
    expect(repo.getState(db).config.review_gaps).toEqual(GAPS);
    repo.setReviewGaps(db, [2, 5, 20]);
    expect(repo.getState(db).config.review_gaps).toEqual([2, 5, 20]);
    for (const bad of [[], [0], [1.5], Array<number>(11).fill(1)]) expect(() => repo.setReviewGaps(db, bad)).toThrow();
    repo.resetDefaults(db);
    expect(repo.getState(db).config.review_gaps).toEqual(GAPS);
  });

  it('tells late, today, upcoming and done apart', () => {
    expect(roundStatus(empty, '2025-03-07', '2025-03-08')).toBe('late');
    expect(roundStatus(empty, '2025-03-08', '2025-03-08')).toBe('today');
    expect(roundStatus(empty, '2025-03-09', '2025-03-08')).toBe('upcoming');
    expect(roundStatus({ date: null, total: 5, correct: 5 }, '2025-03-07', '2025-03-08')).toBe('done');
    expect(topicStatus({ id: 1, topic: 'ITIL v4', priority: 'high' as const, subject_id: null, accuracy_target: null, parent_topic_id: null, sort_order: 0, is_custom: 1, rounds: rounds('2025-03-07') }, '2025-03-08', GAPS)).toBe('today');
  });

  it('holds later reviews back while an earlier one is overdue', () => {
    const studied = rounds('2025-03-07');
    // On time, the whole schedule can be planned on; R1 is due on 08/03.
    expect(openDates(studied, '2025-03-08', GAPS)).toEqual(dueDates(studied, GAPS));
    // 40 days on, R1 is overdue: R2 and R3 are not overdue with it.
    expect(openDates(studied, '2025-04-17', GAPS).slice(0, 5)).toEqual(['2025-03-07', '2025-03-08', null, null, null]);
    const topic = { id: 1, topic: 'ITIL v4', priority: null, subject_id: null, accuracy_target: null, parent_topic_id: null, sort_order: 0, is_custom: 1, rounds: studied };
    expect(summarize([topic], '2025-04-17', GAPS)).toMatchObject({ late: 1, today: 0 });
    // A date set by hand that is still to come stays.
    studied[3] = { ...empty, date: '2025-05-01' };
    expect(openDates(studied, '2025-04-17', GAPS)[3]).toBe('2025-05-01');
    // A result after the skipped review is counted from again.
    studied[2] = { date: '2025-03-20', total: 10, correct: 8 };
    studied[3] = empty;
    expect(openDates(studied, '2025-04-17', GAPS)[3]).toBe('2025-04-19');
  });

  it('shows counts in place of the share of a few answers', () => {
    expect([thinScore(2, 2), thinScore(0, 9), thinScore(10, 10), thinScore(0, 0)]).toEqual(['2/2', '0/9', null, null]);
  });

  it('sums every pass, with the spreadsheet colours', () => {
    const topic = { id: 1, topic: 'ITIL v4', priority: 'high' as const, subject_id: null, accuracy_target: null, parent_topic_id: null, sort_order: 0, is_custom: 1, rounds: rounds('2025-03-07') };
    topic.rounds[0] = { date: '2025-03-07', total: 3190, correct: 2476 };
    topic.rounds[1] = { date: null, total: 569, correct: 465 };
    const totals = summarize([topic], '2025-03-08', GAPS);
    expect(totals).toMatchObject({ topics: 1, studied: 1, total: 3759, correct: 2941, late: 0 });
    expect(formatAccuracy(totals.accuracy)).toBe('78.2%');
    expect([0.857, 0.85, 0.7, 0.676].map((r) => accuracyTone(r))).toEqual(['text-ok', 'text-ok', 'text-caution', 'text-danger']);
    expect([0.6, 0.57, 0.44].map((r) => accuracyTone(r, 60))).toEqual(['text-ok', 'text-caution', 'text-danger']);
    expect([targetFor('high'), targetFor('medium'), targetFor(null)]).toEqual([100, 50, 30]);
  });
});
