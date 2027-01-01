import { describe, expect, it } from 'vitest';
import type { AppState, Day, Subject, SubjectProgress } from '../src/db/types';
import { nextOffer } from '../src/domain/offer';
import { emptyProgress } from '../src/domain/progress';

// Monday 2026-01-05, with an hour planned every day.
const START = '2026-01-05';
const TODAY = '2026-01-15';
const days: Day[] = Array.from({ length: 7 }, (_, i) => ({ day_index: i, day_label: '', net_hours: 1 }));

const subject = (id: number, activated_on: string | null): Subject => ({
  id, name: `S${id}`, emphasis: 1, sort_order: id, module_id: null, points: null, weight: null, accuracy_target: null, color: null, activated_on, active_days: 0,
});
const lessons = (id: number, current: number, total: number): SubjectProgress => ({ ...emptyProgress(id), current_lesson: current, total_lessons: total });
const studied = (minutes: number, ...ids: number[]) => ids.map((subject_id) => ({ date: START, subject_id, minutes }));

interface Given {
  subjects?: Subject[];
  progress?: SubjectProgress[];
  studyLog?: AppState['studyLog'];
  exam?: string | null;
  plan?: string | null;
}

/** One active subject whose reading is done and which was studied enough, with S2 queued. */
const offer = (given: Given = {}, today = TODAY) =>
  nextOffer(
    {
      days,
      profile: { plan_start: given.plan === undefined ? START : given.plan, exam_date: given.exam ?? null } as AppState['profile'],
      subjects: given.subjects ?? [subject(1, START), subject(2, null)],
      progress: given.progress ?? [lessons(1, 10, 10)],
      studyLog: given.studyLog ?? studied(600, 1),
    },
    today,
  );

describe('the next subject the plan offers', () => {
  it('is the first of the queue once reading and pace allow', () => {
    expect(offer({ subjects: [subject(1, START), subject(3, null), subject(2, null)] })).toEqual({ subject: { id: 2, name: 'S2' }, blocked: null });
  });

  it('is nothing without a plan or a queue', () => {
    expect(offer({ plan: null })).toBeNull();
    expect(offer({ subjects: [subject(1, START)] })).toBeNull();
  });

  it('does not count the time on a queued subject toward the pace', () => {
    expect(offer({ studyLog: [...studied(10, 1), ...studied(6000, 2)] })?.blocked).toMatchObject({ kind: 'pace' });
  });

  it('asks for one finished reading for each subject added', () => {
    expect(offer({ progress: [] })?.blocked).toEqual({ kind: 'reading', tracked: false });
    expect(offer({ progress: [lessons(1, 9, 10)] })?.blocked).toEqual({ kind: 'reading', tracked: true });
    const added = [subject(1, START), subject(2, '2026-01-10'), subject(3, null)];
    expect(offer({ subjects: added })?.blocked).toEqual({ kind: 'reading', tracked: true });
    expect(offer({ subjects: added, progress: [lessons(1, 10, 10), lessons(2, 4, 4)], studyLog: studied(300, 1, 2) })?.blocked).toBeNull();
  });

  it('asks for 80% of the planned time and every active subject studied', () => {
    // Ten days before today, an hour each.
    expect(offer({ studyLog: studied(479, 1) })?.blocked).toEqual({ kind: 'pace', percent: 79 });
    expect(offer({ studyLog: studied(480, 1) })?.blocked).toBeNull();
    const two = [subject(1, START), subject(2, START), subject(3, null)];
    expect(offer({ subjects: two })?.blocked).toEqual({ kind: 'unstudied', names: ['S2'] });
  });

  it('judges only the last 28 days', () => {
    // Studied once, on Day 1, and never since.
    expect(offer({}, '2026-03-05')?.blocked).toEqual({ kind: 'pace', percent: 0 });
  });

  it('stops at the cap', () => {
    const full = [...Array.from({ length: 8 }, (_, i) => subject(i + 1, START)), subject(9, null)];
    expect(offer({ subjects: full })?.blocked).toEqual({ kind: 'limit', cap: 8 });
  });

  it('with an exam ahead, spaces offers without asking for finished reading, and stops 90 days before', () => {
    const exam = '2026-12-01';
    expect(offer({ exam, progress: [] })?.blocked).toEqual({ kind: 'spacing', days: 20 });
    expect(offer({ exam, progress: [], studyLog: [{ date: '2026-02-01', subject_id: 1, minutes: 2000 }] }, '2026-02-04')?.blocked).toBeNull();
    expect(offer({ exam: '2026-04-15' })?.blocked).toEqual({ kind: 'exam' });
    expect(offer({ exam: '2026-04-16' })?.blocked).toEqual({ kind: 'spacing', days: 20 });
  });
});
