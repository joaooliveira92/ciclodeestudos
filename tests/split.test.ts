import { describe, expect, it } from 'vitest';
import type { Activity, AppState, QuestionTopic, Subject, SubjectProgress } from '../src/db/types';
import { emptyProgress } from '../src/domain/progress';
import { studySplits, theoryTarget } from '../src/domain/split';
import { ROUND_COUNT } from '../src/db/types';

const START = '2026-01-01';
const DAY_100 = '2026-04-10';

const subject = (id: number, activated_on: string | null): Subject => ({
  id, name: `S${id}`, emphasis: 1, sort_order: id, module_id: null, points: null, weight: null, accuracy_target: null, color: null, activated_on, active_days: 0, foundation_emphasis: null, short_name: '', is_custom: 1, in_cycle: 1,
});
const lessons = (id: number, current: number, total: number): SubjectProgress => ({ ...emptyProgress(id), current_lesson: current, total_lessons: total });
const session = (subject_id: number, minutes: number, questions_total: number | null, date = DAY_100) =>
  ({ subject_id, minutes, questions_total, date }) as Activity;

const splits = (given: Partial<{ subjects: Subject[]; progress: SubjectProgress[]; activities: Activity[]; questions: QuestionTopic[]; exam: string; plan: string | null; phase: 'pre' | 'post' }>, today = DAY_100) =>
  studySplits(
    {
      profile: { plan_start: given.plan === undefined ? START : given.plan, exam_date: given.exam ?? null, study_phase: given.phase ?? 'pre' } as AppState['profile'],
      subjects: given.subjects ?? [subject(1, START)],
      progress: given.progress ?? [],
      activities: given.activities ?? [],
      questions: given.questions ?? [],
      mockExams: [],
      config: { accuracy_target: 85, review_gaps: [1, 7, 30, 40] } as AppState['config'],
    },
    today,
  );

describe('theory and questions', () => {
  it('start at 70/30 and move with lessons read, up to twice as fast as age', () => {
    expect([theoryTarget(0, 'pre'), theoryTarget(0.5, 'pre'), theoryTarget(1, 'pre'), theoryTarget(3, 'pre')]).toEqual([70, 50, 30, 30]);
    const old = subject(1, START);
    const late = subject(2, DAY_100);
    const targets = splits({ subjects: [old, late], progress: [lessons(1, 9, 10), lessons(2, 10, 10)] });
    expect([targets.get(1)!.target, targets.get(2)!.target]).toEqual([34, 70]);
    // None read holds nothing back: age alone moves it.
    expect(splits({ subjects: [old], progress: [lessons(1, 0, 10)] }).get(1)!.target).toBe(37);
  });

  it('give theory back while accuracy stalls below the target, naming the weak topics', () => {
    const answered = (date: string, correct: number, topic_id: number | null = null) =>
      ({ subject_id: 1, minutes: 60, date, topic_id, review_round: null, questions_total: 20, questions_correct: correct }) as Activity;
    const round = { date: null, total: null, correct: null };
    const topics = [{ id: 5, topic: 'Taxes', priority: 'medium', subject_id: 1, accuracy_target: null, rounds: Array.from({ length: ROUND_COUNT }, () => round) }] as QuestionTopic[];
    const of = (before: number, recent: number, phase: 'pre' | 'post' = 'pre') =>
      splits({ subjects: [subject(1, START)], questions: topics, phase, activities: [answered('2026-03-01', before), answered(DAY_100, recent, 5)] }).get(1)!;
    expect(of(18, 10)).toMatchObject({ target: 47, review: { weak: ['Taxes'] } });
    expect(of(10, 10).target).toBe(47);
    // Rising, or fine already, changes nothing.
    expect(of(10, 16)).not.toHaveProperty('review');
    expect(of(20, 18)).not.toHaveProperty('review');
    expect(of(18, 10, 'post')).not.toHaveProperty('review');
  });

  it('follow the subject’s own age when no lessons are counted', () => {
    const targets = splits({ subjects: [subject(1, START), subject(2, '2026-02-09'), subject(3, DAY_100)] });
    expect([...targets.values()].map((s) => s.target)).toEqual([37, 50, 70]);
  });

  it('add the days before a stay in the queue to the age', () => {
    const resumed = { ...subject(1, DAY_100), active_days: 60 };
    expect(splits({ subjects: [resumed] }).get(1)!.target).toBe(50);
  });

  it('hold theory low in the sprint, and take none up in its last 14 days', () => {
    expect([theoryTarget(0, 'post'), theoryTarget(1, 'post'), theoryTarget(0, 'post', true)]).toEqual([30, 30, 0]);
    const given = { subjects: [subject(1, DAY_100)], exam: '2026-04-24', phase: 'post' as const };
    expect(splits(given).get(1)!.target).toBe(0);
    expect(splits({ ...given, exam: '2026-04-25' }).get(1)!.target).toBe(30);
    // The phase decides, not the date alone.
    expect(splits({ ...given, phase: 'pre' }).get(1)!.target).toBe(70);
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

  it('leave out the queued subjects of a plan, and age the others from their first session without one', () => {
    expect([...splits({ subjects: [subject(1, START), subject(2, null)] }).keys()]).toEqual([1]);
    const without = splits({ plan: null, subjects: [subject(1, null)], activities: [session(1, 30, null, START)] });
    expect(without.get(1)!.target).toBe(37);
  });
});
