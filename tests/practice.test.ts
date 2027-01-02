import { describe, expect, it } from 'vitest';
import type { Activity, QuestionTopic, Round, Subject } from '../src/db/types';
import { pace, subjectRows } from '../src/domain/analytics';
import { commitQuestions } from '../src/domain/parse';
import { sessionResults, withSessions } from '../src/domain/practice';
import { summarize, topicTotals } from '../src/domain/questions';
import { bySubject, datedPasses } from '../src/domain/stats';

const GAPS = [1, 7];
const TODAY = '2026-03-10';
const empty: Round = { date: null, total: null, correct: null };
const topic = (id: number, subject_id: number | null, first: Round = empty): QuestionTopic => ({
  id,
  subject_id,
  topic: `T${id}`,
  priority: null,
  accuracy_target: null, parent_topic_id: null, sort_order: 0, is_custom: 1,
  rounds: [first, ...Array.from({ length: 10 }, () => empty)],
});
const activity = (subject_id: number, topic_id: number | null, total: number | null, correct: number | null) =>
  ({ date: TODAY, subject_id, topic_id, questions_total: total, questions_correct: correct, review_round: null }) as Activity;
const subjects = [{ id: 1, name: 'Networks', emphasis: 1, points: null, weight: null, in_cycle: 1 }] as Subject[];

const ledger = [topic(1, 1, { date: TODAY, total: 10, correct: 5 }), topic(2, 1)];
// One with the topic, one without, one of a topic since deleted, one with no questions.
const results = sessionResults([activity(1, 1, 10, 9), activity(1, null, 20, 10), activity(1, 99, 4, 4), activity(1, 2, null, null)], ledger);
const topics = withSessions(ledger, results);

describe('session results', () => {
  it('add to their topic without touching its passes', () => {
    expect(topicTotals(topics[0])).toMatchObject({ total: 20, correct: 14 });
    expect(topics[0].rounds).toBe(ledger[0].rounds);
    expect(topics[1]).toBe(ledger[1]);
    expect(summarize(topics, TODAY, GAPS)).toMatchObject({ total: 20, correct: 14, studied: 1 });
  });

  it('count in the subject once, with a topic or not', () => {
    const [row] = bySubject(subjects, topics, TODAY, GAPS, results);
    expect(row).toMatchObject({ total: 44, correct: 28, loose: { total: 24, correct: 14 } });
    expect(subjectRows(subjects, topics, TODAY, GAPS, results)[0]).toMatchObject({ total: 44, correct: 28 });
  });

  it('are dated by their session, and count towards the pace', () => {
    const { dated } = datedPasses(topics, GAPS, results);
    expect(dated.reduce((n, p) => n + p.total, 0)).toBe(44);
    expect(pace(topics, GAPS, TODAY, '2026-04-01', results)).toMatchObject({ done: 20, current: 44 / 30 });
  });

  it('of a subject that is gone stay apart', () => {
    const lost = sessionResults([activity(7, null, 3, 1)], []);
    expect(bySubject(subjects, [], TODAY, GAPS, lost).at(-1)).toMatchObject({ id: null, name: 'No subject', total: 3 });
  });
});

describe('a session that recorded a pass', () => {
  const recorded = { ...activity(1, 1, 10, 9), review_round: 0 };

  it('is counted on the pass alone', () => {
    expect(sessionResults([recorded], ledger)).toEqual([]);
  });

  it('counts by itself once the pass is erased, or its topic deleted', () => {
    expect(sessionResults([recorded], [topic(1, 1)])).toMatchObject([{ total: 10, topicId: 1 }]);
    expect(sessionResults([recorded], [])).toMatchObject([{ total: 10, topicId: null }]);
  });
});

describe('commitQuestions', () => {
  it('takes both counts or neither, whole and in range', () => {
    expect(commitQuestions('', ' ')).toEqual({ questions: null });
    expect(commitQuestions('10', '0')).toEqual({ questions: { total: 10, correct: 0 } });
    for (const [total, correct] of [['10', ''], ['', '1'], ['10', '11'], ['10', '2,5'], ['-1', '0']]) {
      expect(commitQuestions(total, correct)).toHaveProperty('error');
    }
  });
});
