import { describe, expect, it } from 'vitest';
import { ROUND_COUNT, type Activity, type Day, type QuestionTopic, type StudyCursor } from '../src/db/types';
import type { CycleItem } from '../src/domain/calc';
import { dueReviews, followingItem, lastStudy, nextSession, nextStudy, weekReview, withSession } from '../src/domain/today';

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

describe('followingItem', () => {
  const after = (c: StudyCursor, list = items) => followingItem(list, c)?.subject.id;

  it('takes the next subject of the cursor, also while a block is unfinished', () => {
    expect(after(cursor(2, 25, 1))).toBe(1);
  });

  it('follows the order of the cycle when that subject is unset or gone', () => {
    expect([after(cursor(1)), after(cursor(3, 0, 99)), after(cursor(null))]).toEqual([2, 1, 1]);
    expect(after(cursor(null), [])).toBeUndefined();
  });
});

const topic = (id: number, dates: string[], priority: QuestionTopic['priority'] = null): QuestionTopic => ({
  id,
  topic: `T${id}`,
  priority,
  subject_id: 1,
  accuracy_target: null, parent_topic_id: null, sort_order: 0, is_custom: 1,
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
        topic(3, ['2030-01-09'], 'high'),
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

// Two hours on weekdays, none at the weekend: ten a week.
const days = [2, 2, 2, 2, 2, 0, 0].map((net_hours, day_index) => ({ day_index, day_label: '', net_hours }) as Day);
const studied = (entries: Record<string, number>) => new Map(Object.entries(entries));
const WEDNESDAY = '2030-03-13';

describe('weekReview', () => {
  it('has nothing to say before the first study or without hours', () => {
    expect(weekReview(days, studied({}), WEDNESDAY)).toBeNull();
    expect(weekReview(days.map((d) => ({ ...d, net_hours: 0 })), studied({ [WEDNESDAY]: 60 }), WEDNESDAY)).toBeNull();
  });

  it('counts the shortfall up to yesterday and spreads the rest over the study days left', () => {
    const review = weekReview(days, studied({ '2030-03-04': 60, '2030-03-11': 90 }), WEDNESDAY)!;
    expect(review).toMatchObject({ behind: 150, left: 510, daysLeft: 3, daily: null, over: 150 });
    expect(review.weeks).toEqual([
      { from: '2030-03-11', planned: 600, done: 90 },
      { from: '2030-03-04', planned: 600, done: 60 },
    ]);
  });

  it('plans the first week from the first study on', () => {
    const review = weekReview(days, studied({ [WEDNESDAY]: 30 }), WEDNESDAY)!;
    expect(review).toMatchObject({ behind: 0, left: 330 });
    expect(review.weeks).toHaveLength(1);
  });

  it('shares what is left only while no day is asked for more than its plan', () => {
    const on = (entries: Record<string, number>, list = days) => weekReview(list, studied(entries), WEDNESDAY)!;
    // Ahead: 300 minutes over three days of 120.
    expect(on({ '2030-03-11': 180, '2030-03-12': 120 })).toMatchObject({ daysLeft: 3, daily: 100, over: 0 });
    // A share of exactly the day's hours still fits.
    expect(on({ '2030-03-11': 120, '2030-03-12': 120 })).toMatchObject({ daily: 120, over: 0 });
    // Wednesday's hours are met, so only what is over them can't be asked of it again.
    expect(on({ '2030-03-11': 60, [WEDNESDAY]: 120 })).toMatchObject({ left: 420, daysLeft: 2, daily: null, over: 180 });
    // With 60 of today's 120 done, an equal 120 would take today past its plan.
    expect(on({ '2030-03-11': 60, [WEDNESDAY]: 60 })).toMatchObject({ daysLeft: 3, daily: null, over: 180 });
    // A short Friday: the plan still covers the week, but not in equal shares.
    const short = days.map((d) => (d.day_index === 4 ? { ...d, net_hours: 1 } : d));
    expect(on({ '2030-03-11': 120, '2030-03-12': 120 }, short)).toMatchObject({ left: 300, daily: null, over: 0 });
  });

  it('has no study day left at the weekend', () => {
    expect(weekReview(days, studied({ '2030-03-11': 60 }), '2030-03-16')).toMatchObject({ behind: 540, daysLeft: 0 });
  });

  it('says the plan keeps being missed only after three whole weeks under 90%', () => {
    const short = { '2030-02-18': 60, '2030-02-25': 60, '2030-03-04': 60 };
    expect(weekReview(days, studied(short), WEDNESDAY)!.keepsMissing).toBe(true);
    expect(weekReview(days, studied({ ...short, '2030-03-04': 540 }), WEDNESDAY)!.keepsMissing).toBe(false);
    // Starting on a Tuesday leaves that week out.
    const late = { '2030-02-19': 60, '2030-02-25': 60, '2030-03-04': 60 };
    expect(weekReview(days, studied(late), WEDNESDAY)!.keepsMissing).toBe(false);
  });
});

describe('withSession', () => {
  // 23:30 on the Tuesday in Sao Paulo.
  const startedAt = Date.parse('2030-03-13T02:30:00Z');
  const saved = studied({ '2030-03-12': 30 });

  it('adds the session to the day it began, rounded as saving does', () => {
    expect(withSession(saved, startedAt, 40 * 60 + 30)).toEqual(studied({ '2030-03-12': 71 }));
    expect(saved).toEqual(studied({ '2030-03-12': 30 }));
  });

  it('adds nothing for a session of seconds', () => {
    expect(withSession(studied({}), startedAt, 29)).toEqual(studied({}));
  });
});

describe('nextSession', () => {
  it('splits a long block into equal sessions that stay the same as it is worked through', () => {
    expect(nextSession(90, 90)).toEqual({ sessions: 1, minutes: 90 });
    expect(nextSession(133, 90)).toEqual({ sessions: 2, minutes: 67 });
    expect(nextSession(133 - 67, 90)).toEqual({ sessions: 1, minutes: 66 });
    expect(nextSession(200, 90)).toEqual({ sessions: 3, minutes: 67 });
    expect(nextSession(200 - 67, 90)).toEqual({ sessions: 2, minutes: 67 });
  });
});

describe('lastStudy', () => {
  // In the order the database gives them: by date and start.
  const did = (id: number, topic_id: number | null, notes = '', subject_id = 1) => ({ id, subject_id, topic_id, notes }) as Activity;
  const topics = [topic(1, []), topic(2, []), { ...topic(3, []), subject_id: 2 }];
  const found = (activities: Activity[]) => {
    const { topic, noted } = lastStudy(activities, topics, 1);
    return [topic?.id ?? null, noted?.id ?? null];
  };

  it('takes the latest topic and note of the subject, not of another', () => {
    expect(found([did(1, 1, 'old'), did(2, 2, 'page 42'), did(3, 3, 'other', 2)])).toEqual([2, 2]);
  });

  it('looks past a session saved without one of them', () => {
    expect(found([did(1, 1), did(2, null, 'commas'), did(3, null, '  \n')])).toEqual([1, 2]);
  });

  it('passes over a topic that was deleted or moved to another subject', () => {
    expect(found([did(1, 1), did(2, 9), did(3, 3)])).toEqual([1, null]);
    expect(found([])).toEqual([null, null]);
  });
});
