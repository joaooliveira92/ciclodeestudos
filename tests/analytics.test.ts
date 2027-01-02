import { describe, expect, it } from 'vitest';
import type { QuestionTopic, Round, Subject } from '../src/db/types';
import * as a from '../src/domain/analytics';

const GAPS = [1, 7];
const TODAY = '2026-03-10';
const empty: Round = { date: null, total: null, correct: null };
const done = (total: number, correct: number, date: string | null = null): Round => ({ date, total, correct });
const topic = (subject_id: number, rounds: Round[], priority: QuestionTopic['priority'] = null): QuestionTopic => ({
  id: subject_id, topic: 't', priority, subject_id, accuracy_target: null, parent_topic_id: null, sort_order: 0, is_custom: 1, rounds: Array.from({ length: 11 }, (_, i) => rounds[i] ?? empty),
});
const subject = (id: number, points: number | null, patch: Partial<Subject> = {}): Subject => ({
  id, name: `S${id}`, emphasis: 1, sort_order: id, module_id: null, points, weight: null, accuracy_target: null, color: null, activated_on: null, active_days: 0, foundation_emphasis: null, short_name: '', is_custom: 1, in_cycle: 1, ...patch,
});
const rows = (subjects: Subject[], topics: QuestionTopic[]) => a.subjectRows(subjects, topics, TODAY, GAPS);

describe('verdict', () => {
  // S1: 20 points at 50%; S2: 10 points at 90%; S3: too few answers; S4: none.
  const list = rows(
    [subject(1, 20), subject(2, 10), subject(3, 30), subject(4, 5)],
    [
      topic(1, [done(100, 50, '2026-03-09')]),
      topic(2, [done(100, 90, '2026-03-09')]),
      topic(3, [done(29, 29, '2026-03-09')]),
    ],
  );

  it('scores only the measured subjects', () => {
    const p = a.projection(list)!;
    expect(p.score).toBeCloseTo((20 * 0.5 + 10 * 0.9) / 30);
    expect([p.measuredValue, p.totalValue]).toEqual([30, 65]);
    expect(p.low).toBeLessThan(p.score);
    expect(p.high).toBeGreaterThan(p.score);
  });

  it('has nothing to say without a measured subject', () => {
    expect(a.projection(rows([subject(1, 10)], []))).toBeNull();
    expect(a.projection([])).toBeNull();
  });

  it('ranks by what is still to be won, against the target given', () => {
    expect(a.ranking(list, 85).map((r) => [r.row.id, r.stake && +r.stake.toFixed(2)])).toEqual([[1, 7], [2, 0], [3, null], [4, null]]);
    expect(a.stakeOf(list[1], 95)).toBeCloseTo(0.5);
  });

  it('asks nothing of a subject on target with nothing late', () => {
    // Every first review fell due on 10/03, today: nothing is late yet.
    expect(a.nextSteps(list, 85).map((s) => [s.row.id, s.kind])).toEqual([[1, 'practice'], [3, 'measure'], [4, 'measure']]);
  });

  it('asks for the points, not for more questions, of a subject without them', () => {
    const answered = [topic(1, [done(50, 40)]), topic(2, [done(10, 8)])];
    const without = rows([subject(1, null), subject(2, null), subject(3, 10)], answered);
    expect(a.nextSteps(without, 85).map((s) => [s.row.id, s.kind])).toEqual([[3, 'measure'], [1, 'points'], [2, 'points']]);
  });

  it('lets the weight reorder subjects, and uses the emphasis without points', () => {
    const topics = [topic(1, [done(100, 50)]), topic(2, [done(100, 70)])];
    expect(a.ranking(rows([subject(1, 10), subject(2, 10, { weight: 5 })], topics), 85)[0].row.id).toBe(2);
    expect(rows([subject(1, null, { emphasis: 1.5 })], []).map((r) => r.value)).toEqual([1.5]);
  });

  it('compares effort with value', () => {
    const gaps = a.effortGap(rows([subject(1, 30), subject(2, 10)], [topic(1, [done(50, 1)]), topic(2, [done(50, 1)])]));
    expect(gaps.map((g) => g.gap)).toEqual([-25, 25]);
  });
});

describe('diagnosis', () => {
  it('pools each pass and leaves out thin ones', () => {
    const topics = [topic(1, [done(20, 10), done(5, 5)]), topic(2, [done(20, 20)])];
    expect(a.retention(topics, GAPS).map((p) => p.accuracy)).toEqual([0.75, null, null]);
  });

  it('puts every topic in one state', () => {
    const topics = [
      topic(1, [done(1, 1, '2026-01-01'), done(1, 1, '2026-01-02'), done(1, 1, '2026-01-09')]),
      topic(2, [done(1, 1, '2026-03-10')]),
      topic(3, [done(1, 1, '2026-03-01')]),
      topic(4, [empty]),
    ];
    expect(a.topicStates(topics, TODAY, GAPS)).toEqual({ done: 1, ok: 1, late: 1, new: 1 });
  });
});

describe('pressure', () => {
  // R1 of each was due on 02/03. R2 waits for it, so it isn't late too.
  const late = [topic(1, [done(1, 1, '2026-03-01')], 'low'), topic(2, [done(1, 1, '2026-03-01')], 'high')];

  it('works the backlog off, most urgent first', () => {
    const forecast = a.reviewForecast(late, TODAY, GAPS, 3, 1);
    expect(forecast.late).toBe(2);
    expect(forecast.series.map((d) => [d.high, d.low])).toEqual([[0, 1], [0, 0], [0, 0], [0, 0]]);
    expect(forecast.clearsIn).toBe(1);
    expect(a.reviewForecast(late, TODAY, GAPS, 3, 0).clearsIn).toBeNull();
  });

  it('adds up the weeks of the study log', () => {
    const log = [
      { date: '2025-01-01', subject_id: 1, minutes: 99 },
      { date: '2026-03-02', subject_id: 1, minutes: 30 },
      { date: '2026-03-08', subject_id: 2, minutes: 30 },
      { date: '2026-03-09', subject_id: 1, minutes: 10 },
    ];
    expect(a.studyWeeks(log, TODAY, 2)).toEqual([{ date: '2026-03-02', minutes: 60 }, { date: '2026-03-09', minutes: 10 }]);
  });

  it('paces the question targets to the exam', () => {
    const p = a.pace([topic(1, [done(80, 40, '2026-03-10')]), topic(2, [], 'high')], GAPS, TODAY, '2026-03-20');
    expect([p.goal, p.done, p.daysLeft, p.needed]).toEqual([130, 30, 10, 10]);
    expect(a.pace([], GAPS, TODAY, '2026-03-01').needed).toBeNull();
  });

  it('starts the heat map on a Monday and ends it today', () => {
    const days = a.heatDays([], GAPS, TODAY, 26);
    expect([days[0].date, days.at(-1)!.date, days.length]).toEqual(['2025-09-15', TODAY, 177]);
  });
});

describe('a subject with its own target', () => {
  it('is measured against it instead of the general one', () => {
    const done = [{ date: '2025-01-01', total: 40, correct: 32 }];
    const list = a.subjectRows([subject(1, 10, { accuracy_target: 70 }), subject(2, 10)], [topic(1, done), topic(2, done)], '2025-01-02', GAPS);
    expect(a.ranking(list, 85).map(({ row, stake }) => [row.id, stake!.toFixed(2)])).toEqual([[2, '0.50'], [1, '0.00']]);
  });
});
