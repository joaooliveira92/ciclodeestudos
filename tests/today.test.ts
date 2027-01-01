import { describe, expect, it } from 'vitest';
import { ROUND_COUNT, type QuestionTopic, type StudyCursor } from '../src/db/types';
import type { CycleItem } from '../src/domain/calc';
import { dueReviews, nextStudy } from '../src/domain/today';

const items = [1, 2, 3].map((id) => ({ subject: { id, name: `S${id}` }, allocated: 60 }) as CycleItem);
const cursor = (stopped: number | null, elapsed = 0, next: number | null = null): StudyCursor => ({
  stopped_subject_id: stopped,
  next_subject_id: next,
  elapsed_minutes: elapsed,
  updated_on: null,
});
const pick = (c: StudyCursor, list = items) => {
  const next = nextStudy(list, c);
  return next && [next.item.subject.id, next.minutes, next.continuing];
};

describe('nextStudy', () => {
  it('finishes the block left halfway before moving on', () => {
    expect(pick(cursor(2, 25, 3))).toEqual([2, 35, true]);
  });

  it('moves to the next subject once the block is done or was concluded', () => {
    expect(pick(cursor(2, 60, 1))).toEqual([1, 60, false]);
    expect(pick(cursor(2, 0, 3))).toEqual([3, 60, false]);
    expect(pick(cursor(3, 75))).toEqual([1, 60, false]);
  });

  it('starts at the first subject without a cursor, and has no length without hours', () => {
    expect(pick(cursor(null))).toEqual([1, 60, false]);
    expect(pick(cursor(null), [{ ...items[0], allocated: null }])).toEqual([1, null, false]);
    expect(pick(cursor(null), [])).toBeNull();
  });
});

const topic = (id: number, dates: string[], priority: QuestionTopic['priority'] = null): QuestionTopic => ({
  id,
  topic: `T${id}`,
  priority,
  subject_id: 1,
  accuracy_target: null,
  rounds: Array.from({ length: ROUND_COUNT }, (_, i) =>
    dates[i] ? { date: dates[i], total: 10, correct: 8 } : { date: null, total: null, correct: null },
  ),
});

describe('dueReviews', () => {
  it('lists the first pending review of each topic that has one due, oldest first, then by priority', () => {
    const list = dueReviews(
      [
        topic(1, ['2030-01-09']),
        topic(2, ['2030-01-01']),
        topic(3, ['2030-01-09'], 'alta'),
        topic(4, ['2030-01-10']),
        topic(5, []),
        topic(6, ['2030-01-01', '2030-01-02']),
      ],
      '2030-01-10',
      [1, 7],
    );
    expect(list.map((r) => [r.topic.id, r.index, r.due])).toEqual([
      [2, 1, '2030-01-02'],
      [6, 2, '2030-01-09'],
      [3, 1, '2030-01-10'],
      [1, 1, '2030-01-10'],
    ]);
  });
});
