import { describe, expect, it } from 'vitest';
import { DEFAULT_REVIEW_GAPS as GAPS, ROUND_COUNT, type QuestionTopic, type Round } from '../src/db/types';
import { byAccuracy, bySubject, datedPasses, mondayOf, periodSummary, series, upcomingReviews } from '../src/domain/stats';

const empty: Round = { date: null, total: null, correct: null };
const topic = (id: number, subject_id: number | null, ...rounds: Round[]): QuestionTopic => ({
  id,
  topic: `T${id}`,
  priority: null,
  subject_id,
  accuracy_target: null, parent_topic_id: null, sort_order: 0, is_custom: 1,
  rounds: Array.from({ length: ROUND_COUNT }, (_, i) => rounds[i] ?? empty),
});

const topics = [
  topic(1, 4, { date: '2025-01-01', total: 10, correct: 8 }, { date: null, total: 5, correct: 5 }),
  topic(2, null, { date: null, total: 7, correct: 1 }),
];

describe('statistics', () => {
  it('puts each pass on its date and leaves the undated ones aside', () => {
    const { dated, undated } = datedPasses(topics, GAPS);
    expect(dated).toEqual([
      { date: '2025-01-01', total: 10, correct: 8 },
      { date: '2025-01-02', total: 5, correct: 5 },
    ]);
    expect(undated).toBe(7);
    expect(periodSummary(dated, '2025-01-01', '2025-01-07')).toMatchObject({ days: 7, daysStudied: 2, total: 15, correct: 13, perWeek: 15 });
  });

  it('groups by week from Monday', () => {
    expect([mondayOf('2025-01-01'), mondayOf('2025-01-06'), mondayOf('2025-01-12')]).toEqual(['2024-12-30', '2025-01-06', '2025-01-06']);
    const weekly = series(datedPasses(topics, GAPS).dated, '2025-01-02', '2025-01-08', 'week');
    expect(weekly).toEqual([
      { date: '2024-12-30', total: 5, correct: 5 },
      { date: '2025-01-06', total: 0, correct: 0 },
    ]);
  });

  it('counts pending reviews by day and totals by subject', () => {
    // R2 of the first topic falls 7 days after its R1.
    expect(upcomingReviews(topics, '2025-01-09', 2, GAPS).map((d) => d.count)).toEqual([1, 0]);
    const subject = (id: number, name: string) => ({ id, name, emphasis: 1, sort_order: id, module_id: null, points: null, weight: null, accuracy_target: null, color: null, activated_on: null, active_days: 0, foundation_emphasis: null, short_name: '', is_custom: 1, in_cycle: 1 });
    const rows = bySubject([subject(4, 'Networks'), subject(5, 'Banks'), subject(6, '')], topics, '2025-01-03', GAPS);
    expect(rows.map((a) => [a.name, a.topics, a.total, a.late])).toEqual([
      ['Networks', 1, 15, 0],
      ['Banks', 0, 0, 0],
      ['No subject', 1, 7, 0],
    ]);
  });
});

describe('byAccuracy', () => {
  const list = [null, 0.9, 0, null, 0.5, 0.9].map((ratio, id) => ({ id, ratio }));
  const ids = (worstFirst: boolean) => byAccuracy(list, (x) => x.ratio, worstFirst).map((x) => x.id);

  it('ranks either way, leaving those without questions last and ties in their order', () => {
    expect(ids(true)).toEqual([2, 4, 1, 5, 0, 3]);
    expect(ids(false)).toEqual([1, 5, 4, 2, 0, 3]);
  });
});
