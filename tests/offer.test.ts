import { describe, expect, it } from 'vitest';
import type { AppState, Day, Subject } from '../src/db/types';
import { nextOffer } from '../src/domain/offer';

// Monday 2026-01-05, with an hour planned every day. TODAY is Day 71, in the first batch.
const START = '2026-01-05';
const TODAY = '2026-03-16';
const DAY_60 = '2026-03-05';
const DAY_61 = '2026-03-06';
const DAY_151 = '2026-06-04';
const days: Day[] = Array.from({ length: 7 }, (_, i) => ({ day_index: i, day_label: '', net_hours: 1 }));

const subject = (id: number, activated_on: string | null): Subject => ({
  id, name: `S${id}`, emphasis: 1, sort_order: id, module_id: null, points: null, weight: null, accuracy_target: null, color: null, activated_on, active_days: 0, foundation_emphasis: null, short_name: '', is_custom: 1, in_cycle: 1,
});
const studied = (minutes: number, ...ids: number[]) => ids.map((subject_id) => ({ date: '2026-03-01', subject_id, minutes }));
const range = (from: number, to: number, activated_on: string | null) => Array.from({ length: to - from + 1 }, (_, i) => subject(from + i, activated_on));

interface Given {
  subjects?: Subject[];
  studyLog?: AppState['studyLog'];
  phase?: 'pre' | 'post';
  plan?: string | null;
}

/** Six core subjects studied enough, with four queued. */
const offer = (given: Given = {}, today = TODAY) =>
  nextOffer(
    {
      days,
      profile: { plan_start: given.plan === undefined ? START : given.plan, study_phase: given.phase ?? 'pre' } as AppState['profile'],
      subjects: given.subjects ?? [...range(1, 6, START), ...range(7, 10, null)],
      studyLog: given.studyLog ?? studied(300, 1, 2, 3, 4, 5, 6),
    },
    today,
  );
const names = (result: ReturnType<typeof offer>) => result!.subjects.map((s) => s.name);

describe('the batch the plan offers', () => {
  it('brings the roster to 9, from the front of the queue', () => {
    const result = offer({ subjects: [...range(1, 6, START), subject(9, null), subject(8, null), subject(7, null), subject(10, null)] });
    expect(names(result)).toEqual(['S7', 'S8', 'S9']);
    expect(result).toMatchObject({ blocked: null, holdback: null });
  });

  it('is nothing without a plan or a queue', () => {
    expect(offer({ plan: null })).toBeNull();
    expect(offer({ subjects: [subject(1, START)] })).toBeNull();
  });

  it('holds everything back for the first 60 days', () => {
    expect(offer({ studyLog: [] }, DAY_60)?.blocked).toEqual({ kind: 'core', day: 61 });
    expect(offer({}, DAY_61)?.blocked).toBeNull();
  });

  it('waits for the next batch once the roster is reached, and grows it to 18', () => {
    const nine = [...range(1, 9, START), ...range(10, 30, null)];
    const log = studied(200, ...range(1, 9, START).map((s) => s.id));
    expect(offer({ subjects: nine, studyLog: log })).toMatchObject({ blocked: { kind: 'schedule', day: 91 }, holdback: null });
    expect(names(offer({ subjects: nine }, DAY_151))).toHaveLength(9);
    expect(offer({ subjects: [...range(1, 18, START), ...range(19, 30, null)] }, DAY_151)?.blocked).toEqual({ kind: 'schedule', day: null });
  });

  it('does not count the time on a queued subject toward the pace', () => {
    expect(offer({ studyLog: [...studied(10, 1), ...studied(6000, 7)] })?.blocked).toMatchObject({ kind: 'pace' });
  });

  it('asks for 80% of the planned time and every active subject studied', () => {
    // 27 days before today, an hour each: 1296 minutes is 80%.
    expect(offer({ studyLog: studied(215, 1, 2, 3, 4, 5, 6) })?.blocked).toEqual({ kind: 'pace', percent: 79 });
    expect(offer({ studyLog: studied(216, 1, 2, 3, 4, 5, 6) })?.blocked).toBeNull();
    expect(offer({ studyLog: studied(300, 1, 2, 3, 4, 5) })?.blocked).toEqual({ kind: 'unstudied', names: ['S6'] });
  });

  it('takes up nothing new in the post-notice phase', () => {
    expect(offer({ phase: 'post' })?.blocked).toEqual({ kind: 'exam' });
  });
});
