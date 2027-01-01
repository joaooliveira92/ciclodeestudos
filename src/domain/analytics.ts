/** Everything the statistics page concludes from the data, as pure functions. */
import type { Priority, QuestionTopic, StudyLogEntry, Subject } from '../db/types';
import { isActive } from './calc';
import type { PracticeResult } from './practice';
import { accuracy, addDays, daysBetween, dueDates, roundStatus, targetFor, topicTotals } from './questions';
import { datedPasses, mondayOf, periodSummary, series } from './stats';

/** Fewer answers than this say too little about a subject to score it. */
export const MIN_SAMPLE = 30;
/** And about one pass of the review schedule. */
export const MIN_PASS_SAMPLE = 10;

export interface SubjectRow {
  id: number;
  name: string;
  /** What it is worth: its exam points, or its emphasis while no subject has points. */
  value: number | null;
  weight: number;
  total: number;
  correct: number;
  accuracy: number | null;
  /** The subject's own accuracy target, in percent; null follows the general one. */
  target: number | null;
  /** Reviews past their date. */
  late: number;
  topics: QuestionTopic[];
  /** Its session results, with a topic or not. */
  extra: PracticeResult[];
}

/** Points are what the exam notice says; without any, the emphasis of the cycle stands in. */
export const scoresByPoints = (subjects: Subject[]) => subjects.some((s) => isActive(s) && s.points !== null);

export function subjectRows(
  subjects: Subject[],
  topics: QuestionTopic[],
  today: string,
  gaps: number[],
  extra: PracticeResult[] = [],
): SubjectRow[] {
  const byPoints = scoresByPoints(subjects);
  const members = new Map(subjects.filter(isActive).map((s) => [s.id, [] as QuestionTopic[]]));
  for (const topic of topics) members.get(topic.subject_id!)?.push(topic);
  return subjects.filter(isActive).map((s) => {
    const own = members.get(s.id)!;
    let total = 0;
    let correct = 0;
    let late = 0;
    const answered = extra.filter((r) => r.subjectId === s.id);
    for (const result of answered) {
      // One with a topic is already in that topic's totals.
      if (result.topicId !== null) continue;
      total += result.total;
      correct += result.correct;
    }
    for (const topic of own) {
      const sums = topicTotals(topic);
      total += sums.total;
      correct += sums.correct;
      const due = dueDates(topic.rounds, gaps);
      late += topic.rounds.filter((round, i) => i > 0 && roundStatus(round, due[i], today) === 'late').length;
    }
    return {
      id: s.id,
      name: s.name,
      value: byPoints ? s.points : s.emphasis,
      weight: byPoints ? (s.weight ?? 1) : 1,
      total,
      correct,
      accuracy: accuracy(correct, total),
      target: s.accuracy_target,
      late,
      topics: own,
      extra: answered,
    };
  });
}

export const isMeasured = (row: SubjectRow) => row.value !== null && row.total >= MIN_SAMPLE;

/** The 95% Wilson interval of a share of correct answers: honest with few of them, and near 0 and 100%. */
export function wilson(correct: number, total: number): [low: number, high: number] {
  const z = 1.96;
  const p = correct / total;
  const scale = 1 + (z * z) / total;
  const centre = (p + (z * z) / (2 * total)) / scale;
  const half = (z * Math.sqrt((p * (1 - p)) / total + (z * z) / (4 * total * total))) / scale;
  return [Math.max(0, Math.min(p, centre - half)), Math.min(1, Math.max(p, centre + half))];
}

/**
 * The share of the measured value that would be won at today's accuracy, with its range. Subjects
 * not measured are left out, never counted as zero. Null while none is measured.
 */
export function projection(rows: SubjectRow[]) {
  const sum = (list: SubjectRow[], of: (row: SubjectRow) => number) => list.reduce((acc, row) => acc + of(row), 0);
  const measured = rows.filter(isMeasured);
  const value = sum(measured, (r) => r.value!);
  if (!(value > 0)) return null;
  const share = (of: (row: SubjectRow) => number) => sum(measured, (r) => r.value! * of(r)) / value;
  return {
    score: share((r) => r.accuracy!),
    low: share((r) => wilson(r.correct, r.total)[0]),
    high: share((r) => wilson(r.correct, r.total)[1]),
    measuredValue: value,
    totalValue: sum(rows, (r) => r.value ?? 0),
  };
}

/** What is still to be won by reaching the subject's target, or else `target` (in percent). Null while it isn't measured. */
export const stakeOf = (row: SubjectRow, target: number) =>
  isMeasured(row) ? row.value! * Math.max(0, (row.target ?? target) / 100 - row.accuracy!) : null;

/** Most urgent first: the stake by the student's weight, then late reviews; the unmeasured at the end. */
export function ranking(rows: SubjectRow[], target: number) {
  return rows
    .map((row) => ({ row, stake: stakeOf(row, target) }))
    .sort(
      (a, b) =>
        Number(a.stake === null) - Number(b.stake === null) ||
        (b.stake ?? 0) * b.row.weight - (a.stake ?? 0) * a.row.weight ||
        b.row.late - a.row.late ||
        (b.row.value ?? 0) - (a.row.value ?? 0),
    );
}

export type StepKind = 'late' | 'practice' | 'measure' | 'points';

/** The ranking turned into at most `count` things to do. A subject on target with nothing late asks for none. */
export function nextSteps(rows: SubjectRow[], target: number, count = 3) {
  return ranking(rows, target)
    .flatMap(({ row, stake }) => {
      // Without points a subject is never measured, however many questions it has.
      const unmeasured: StepKind = row.value === null ? 'points' : 'measure';
      const kind: StepKind | null = row.late ? 'late' : stake === null ? unmeasured : stake > 0 ? 'practice' : null;
      return kind ? [{ row, stake, kind }] : [];
    })
    .slice(0, count);
}

/** Share of the questions done minus share of the value, in percentage points. */
export function effortGap(rows: SubjectRow[]) {
  const valued = rows.filter((r) => r.value !== null);
  const questions = valued.reduce((sum, r) => sum + r.total, 0);
  const value = valued.reduce((sum, r) => sum + r.value!, 0);
  if (!questions || !(value > 0)) return [];
  return valued.map((row) => ({
    row,
    questions: row.total / questions,
    value: row.value! / value,
    gap: (row.total / questions - row.value! / value) * 100,
  }));
}

/** Accuracy at the first study and at each review, over all the topics given. */
export function retention(topics: QuestionTopic[], gaps: number[]) {
  return Array.from({ length: gaps.length + 1 }, (_, i) => {
    let total = 0;
    let correct = 0;
    for (const { rounds } of topics) {
      total += rounds[i].total ?? 0;
      correct += rounds[i].correct ?? 0;
    }
    return { pass: i, total, correct, accuracy: total >= MIN_PASS_SAMPLE ? correct / total : null };
  });
}

/** Each subject's accuracy in the last 30 days and before them. */
export function mastery(rows: SubjectRow[], today: string, gaps: number[]) {
  const since = addDays(today, -30);
  return rows.filter(isMeasured).map((row) => {
    const sums = [0, 0, 0, 0];
    for (const pass of datedPasses(row.topics, gaps, row.extra).dated) {
      const at = pass.date >= since ? 0 : 2;
      sums[at] += pass.correct;
      sums[at + 1] += pass.total;
    }
    return { row, now: row.accuracy!, recent: accuracy(sums[0], sums[1]), before: accuracy(sums[2], sums[3]) };
  });
}

export const TOPIC_STATES = ['done', 'ok', 'late', 'new'] as const;
export type TopicState = (typeof TOPIC_STATES)[number];

/** Where each topic stands: every review done, up to date, with a late review, or never studied. */
export function topicStates(topics: QuestionTopic[], today: string, gaps: number[]) {
  const count: Record<TopicState, number> = { done: 0, ok: 0, late: 0, new: 0 };
  for (const { rounds } of topics) {
    const scheduled = rounds.slice(0, gaps.length + 1);
    const due = dueDates(rounds, gaps);
    if (scheduled.every((r) => r.total !== null)) count.done++;
    else if (scheduled.some((r, i) => i > 0 && roundStatus(r, due[i], today) === 'late')) count.late++;
    else if (rounds.every((r) => r.total === null)) count.new++;
    else count.ok++;
  }
  return count;
}

const URGENCY: Record<Priority | 'none', number> = { high: 0, medium: 1, low: 2, none: 2 };

/**
 * The review backlog over the coming days at `perDay` reviews a day, most urgent first. Each entry
 * holds what is left at the end of the day, by priority: high, medium, low or unset. A best case,
 * since a review done late pushes the next one of its topic further.
 */
export function reviewForecast(
  topics: QuestionTopic[],
  today: string,
  gaps: number[],
  days: number,
  perDay: number,
) {
  const arrivals = Array.from({ length: days + 1 }, () => [0, 0, 0]);
  const late = [0, 0, 0];
  for (const topic of topics) {
    const due = dueDates(topic.rounds, gaps);
    const urgency = URGENCY[topic.priority ?? 'none'];
    for (let i = 1; i <= gaps.length; i++) {
      const date = due[i];
      if (topic.rounds[i].total !== null || date === null) continue;
      if (date < today) late[urgency]++;
      else if (daysBetween(today, date) <= days) arrivals[daysBetween(today, date)][urgency]++;
    }
  }
  const left = [...late];
  let clearsIn: number | null = null;
  const series = arrivals.map((arriving, day) => {
    let capacity = perDay;
    for (let u = 0; u < 3; u++) {
      left[u] += arriving[u];
      const served = Math.min(capacity, left[u]);
      left[u] -= served;
      capacity -= served;
    }
    if (clearsIn === null && left.every((n) => n === 0)) clearsIn = day;
    return { date: addDays(today, day), high: left[0], medium: left[1], low: left[2] };
  });
  return { late: late[0] + late[1] + late[2], series, clearsIn: clearsIn as number | null };
}

/** Questions of every day from the Monday `weeks - 1` weeks ago to today. */
export function heatDays(topics: QuestionTopic[], gaps: number[], today: string, weeks = 26, extra: PracticeResult[] = []) {
  return series(datedPasses(topics, gaps, extra).dated, addDays(mondayOf(today), -7 * (weeks - 1)), today, 'day');
}

/** Minutes studied in each of the last `weeks` weeks, this one included. */
export function studyWeeks(log: StudyLogEntry[], today: string, weeks = 12) {
  const first = addDays(mondayOf(today), -7 * (weeks - 1));
  const list = Array.from({ length: weeks }, (_, i) => ({ date: addDays(first, 7 * i), minutes: 0 }));
  for (const entry of log) {
    const week = list[Math.floor(daysBetween(first, entry.date) / 7)];
    if (entry.date >= first && week) week.minutes += entry.minutes;
  }
  return list;
}

/**
 * How far the question targets of the topics are met, and what it takes to meet them by the exam.
 * Questions past a topic's target don't make up for another's.
 */
export function pace(topics: QuestionTopic[], gaps: number[], today: string, examDate: string, extra: PracticeResult[] = []) {
  let goal = 0;
  let done = 0;
  for (const topic of topics) {
    const target = targetFor(topic.priority);
    goal += target;
    done += Math.min(target, topicTotals(topic).total);
  }
  const daysLeft = daysBetween(today, examDate);
  const recent = periodSummary(datedPasses(topics, gaps, extra).dated, addDays(today, -29), today);
  return {
    daysLeft,
    goal,
    done,
    /** Null on the day of the exam and after it. */
    needed: daysLeft > 0 ? (goal - done) / daysLeft : null,
    current: recent.perDay,
  };
}
