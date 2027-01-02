import { describe, expect, it } from 'vitest';
import type { AppState, Day, Subject } from '../src/db/types';
import { nextOffer } from '../src/domain/offer';

// Monday 2026-01-05, with an hour planned every day. TODAY is Day 71.
const START = '2026-01-05';
const TODAY = '2026-03-16';
const DAY_28 = '2026-02-01';
const DAY_29 = '2026-02-02';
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

describe('the subject the plan offers', () => {
  it('is the front of the queue', () => {
    const result = offer({ subjects: [...range(1, 6, START), subject(9, null), subject(8, null), subject(7, null)] });
    expect(result).toEqual({ subject: { id: 7, name: 'S7' }, blocked: null, holdback: null });
  });

  it('is nothing without a plan or a queue', () => {
    expect(offer({ plan: null })).toBeNull();
    expect(offer({ subjects: [subject(1, START)] })).toBeNull();
  });

  it('offers nothing before 28 days of the plan', () => {
    expect(offer({}, DAY_28)?.blocked).toEqual({ kind: 'early', day: 29 });
    const log = studied(300, 1, 2, 3, 4, 5, 6).map((e) => ({ ...e, date: DAY_28 }));
    expect(offer({ studyLog: log }, DAY_29)).toMatchObject({ blocked: null, holdback: null });
  });

  it('waits 10 days after the last addition', () => {
    const added = (on: string) => offer({ subjects: [...range(1, 5, START), subject(6, on), subject(7, null)] });
    // Day 71, less 9 and less 10.
    expect(added('2026-03-07')).toMatchObject({ blocked: { kind: 'spacing', day: 72 }, holdback: null });
    expect(added('2026-03-06')).toMatchObject({ blocked: null });
  });

  it('goes on past any number of subjects', () => {
    const log = studied(100, ...range(1, 30, START).map((s) => s.id));
    expect(offer({ subjects: [...range(1, 30, START), subject(31, null)], studyLog: log })?.blocked).toBeNull();
  });

  it('asks of each week of the ramp-up the hours it had then', () => {
    // Four weeks at half an hour before the hour a day of now: 900 planned minutes of the 27 days, not 1620.
    const profile = { plan_start: '2026-02-17', study_phase: 'pre', ramp_start: '2026-02-17', ramp_hours: '0.5,0.5,0.5,0.5,1', ramp_applied: 1 } as AppState['profile'];
    const subjects = [subject(1, '2026-02-17'), subject(2, null)];
    const pace = (minutes: number) => nextOffer({ days, profile, subjects, studyLog: studied(minutes, 1) }, '2026-03-20')?.holdback;
    expect(pace(720)).toBeNull();
    expect(pace(719)).toEqual({ kind: 'pace', percent: 79 });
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
