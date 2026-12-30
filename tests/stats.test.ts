import { describe, expect, it } from 'vitest';
import type { QuestionTopic, Round } from '../src/db/types';
import { byArea, datedPasses, mondayOf, periodSummary, series, upcomingReviews } from '../src/domain/stats';

const empty: Round = { date: null, total: null, correct: null };
const topic = (id: number, area: string, ...rounds: Round[]): QuestionTopic => ({
  id,
  topic: `T${id}`,
  priority: null,
  area,
  rounds: [0, 1, 2, 3, 4].map((i) => rounds[i] ?? empty),
});

const topics = [
  topic(1, 'TI', { date: '2025-01-01', total: 10, correct: 8 }, { date: null, total: 5, correct: 5 }),
  topic(2, '', { date: null, total: 7, correct: 1 }),
];

describe('statistics', () => {
  it('puts each pass on its date and leaves the undated ones aside', () => {
    const { dated, undated } = datedPasses(topics);
    expect(dated).toEqual([
      { date: '2025-01-01', total: 10, correct: 8 },
      { date: '2025-01-02', total: 5, correct: 5 },
    ]);
    expect(undated).toBe(7);
    expect(periodSummary(dated, '2025-01-01', '2025-01-07')).toMatchObject({ days: 7, daysStudied: 2, total: 15, correct: 13, perWeek: 15 });
  });

  it('groups by week from Monday', () => {
    expect([mondayOf('2025-01-01'), mondayOf('2025-01-06'), mondayOf('2025-01-12')]).toEqual(['2024-12-30', '2025-01-06', '2025-01-06']);
    const weekly = series(datedPasses(topics).dated, '2025-01-02', '2025-01-08', 'week');
    expect(weekly).toEqual([
      { date: '2024-12-30', total: 5, correct: 5 },
      { date: '2025-01-06', total: 0, correct: 0 },
    ]);
  });

  it('counts pending reviews by day and totals by area', () => {
    // R2 of the first topic falls 7 days after its R1.
    expect(upcomingReviews(topics, '2025-01-09', 2).map((d) => d.count)).toEqual([1, 0]);
    expect(byArea(topics, '2025-01-03').map((a) => [a.area, a.topics, a.total, a.late])).toEqual([
      ['TI', 1, 15, 0],
      ['', 1, 7, 0],
    ]);
  });
});
