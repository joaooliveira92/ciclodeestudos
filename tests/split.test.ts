import { describe, expect, it } from 'vitest';
import type { Activity, AppState, Subject, SubjectProgress } from '../src/db/types';
import { emptyProgress } from '../src/domain/progress';
import { studySplits, theoryTarget } from '../src/domain/split';

const START = '2026-01-01';
const DAY_100 = '2026-04-10';

const subject = (id: number, activated_on: string | null): Subject => ({
  id, name: `S${id}`, emphasis: 1, sort_order: id, module_id: null, points: null, weight: null, accuracy_target: null, color: null, activated_on, active_days: 0,
});
const lessons = (id: number, current: number, total: number): SubjectProgress => ({ ...emptyProgress(id), current_lesson: current, total_lessons: total });
const session = (subject_id: number, minutes: number, questions_total: number | null, date = DAY_100) =>
  ({ subject_id, minutes, questions_total, date }) as Activity;

const splits = (given: Partial<{ subjects: Subject[]; progress: SubjectProgress[]; activities: Activity[]; exam: string; plan: string | null }>, today = DAY_100) =>
  studySplits(
    {
      profile: { plan_start: given.plan === undefined ? START : given.plan, exam_date: given.exam ?? null } as AppState['profile'],
      subjects: given.subjects ?? [subject(1, START)],
      progress: given.progress ?? [],
      activities: given.activities ?? [],
    },
    today,
  );

describe('theory and questions', () => {
  it('start at 70/30 and follow the lessons read, whatever the age', () => {
    expect([theoryTarget(0, null), theoryTarget(0.5, null), theoryTarget(1, null), theoryTarget(3, null)]).toEqual([70, 50, 30, 30]);
    const old = subject(1, START);
    const late = subject(2, DAY_100);
    const targets = splits({ subjects: [old, late], progress: [lessons(1, 9, 10)] });
    expect([targets.get(1)!.target, targets.get(2)!.target]).toEqual([34, 70]);
  });

  it('follow the subject’s own age when no lessons are counted', () => {
    const targets = splits({ subjects: [subject(1, START), subject(2, '2026-02-09'), subject(3, DAY_100)] });
    expect([...targets.values()].map((s) => s.target)).toEqual([37, 50, 70]);
  });

  it('add the days before a stay in the queue to the age', () => {
    const resumed = { ...subject(1, DAY_100), active_days: 60 };
    expect(splits({ subjects: [resumed] }).get(1)!.target).toBe(50);
  });

  it('hold theory at 40% or below in the last 60 days before the exam', () => {
    expect([theoryTarget(0, 61), theoryTarget(0, 60), theoryTarget(1, 10)]).toEqual([70, 40, 30]);
    expect(splits({ subjects: [subject(1, DAY_100)], exam: '2026-05-01' }).get(1)!.target).toBe(40);
  });

  it('count a session with no questions as theory, over the last 30 days', () => {
    const activities = [
      session(1, 40, null),
      session(1, 20, 0),
      session(1, 40, 10),
      // A day before the window.
      session(1, 500, null, '2026-03-11'),
    ];
    const split = splits({ subjects: [subject(1, DAY_100)], activities }).get(1)!;
    expect(split).toEqual({ target: 70, actual: 60, behind: 'theory' });
  });

  it('name the mode that is behind, unless within 5 points', () => {
    const behind = (theory: number) =>
      splits({ subjects: [subject(1, DAY_100)], activities: [session(1, theory, null), session(1, 100 - theory, 5)] }).get(1)!.behind;
    expect([behind(64), behind(65), behind(75), behind(76)]).toEqual(['theory', null, null, 'questions']);
    expect(splits({}).get(1)!.behind).toBeNull();
  });

  it('are only for the active subjects of a plan', () => {
    expect(splits({ plan: null }).size).toBe(0);
    expect([...splits({ subjects: [subject(1, START), subject(2, null)] }).keys()]).toEqual([1]);
  });
});
