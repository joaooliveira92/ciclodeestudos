import { subMonths } from 'date-fns';
import type { QuestionTopic, Subject } from '../db/types';
import { isActive } from './calc';
import { dateOf, isoOf } from './date';
import type { PracticeResult } from './practice';
import { accuracy, addDays, daysBetween, dueDates, openDates, topicStatus, topicTotals } from './questions';
import { common } from '../i18n/common';

export interface Bucket {
  /** The day, the Monday that opens the week, or the first of the month. */
  date: string;
  total: number;
  correct: number;
}

/**
 * Every pass with results, and every session's, on its date. Passes of topics that have no date come
 * out as `undated`.
 */
export function datedPasses(topics: QuestionTopic[], gaps: number[], extra: PracticeResult[] = []) {
  const dated: Bucket[] = extra.map(({ date, total, correct }) => ({ date, total, correct }));
  let undated = 0;
  topics.forEach((topic) => {
    const dates = dueDates(topic.rounds, gaps);
    topic.rounds.forEach((round, i) => {
      if (round.total === null) return;
      const date = dates[i];
      if (date === null) undated += round.total;
      else dated.push({ date, total: round.total, correct: round.correct! });
    });
  });
  return { dated, undated };
}

export const mondayOf = (iso: string) => addDays(iso, -((new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7));

const UNITS = {
  day: { keyOf: (d: string) => d, step: 1 },
  week: { keyOf: mondayOf, step: 7 },
  // Past the end of any month, and `keyOf` brings it back to the first.
  month: { keyOf: (d: string) => `${d.slice(0, 7)}-01`, step: 32 },
};

/** One bucket per day, week or month from `from` to `to`, both included, empty ones too. */
export function series(passes: Bucket[], from: string, to: string, unit: keyof typeof UNITS): Bucket[] {
  const { keyOf, step } = UNITS[unit];
  const buckets = new Map<string, Bucket>();
  for (let date = keyOf(from); date <= to; date = keyOf(addDays(date, step))) {
    buckets.set(date, { date, total: 0, correct: 0 });
  }
  passes.forEach((pass) => {
    if (pass.date < from || pass.date > to) return;
    const bucket = buckets.get(keyOf(pass.date))!;
    bucket.total += pass.total;
    bucket.correct += pass.correct;
  });
  return [...buckets.values()];
}

export const PERIODS = ['today', 'yesterday', 'last7', 'last15', 'month', 'lastMonth', 'last6Months', 'lastYear', 'all', 'custom'] as const;
export type Period = (typeof PERIODS)[number];

/**
 * The first and last day of a period, both included. "Last N" counts back from today, today included;
 * "last month" is the calendar month before this one. `all` spans the dates given, and today.
 */
export function periodRange(
  period: Period,
  today: string,
  custom: { from: string; to: string },
  dates: string[],
): [from: string, to: string] {
  const monthStart = `${today.slice(0, 7)}-01`;
  const monthsBack = (months: number) => addDays(isoOf(subMonths(dateOf(today), months)), 1);
  switch (period) {
    case 'today':
      return [today, today];
    case 'yesterday':
      return [addDays(today, -1), addDays(today, -1)];
    case 'last7':
      return [addDays(today, -6), today];
    case 'last15':
      return [addDays(today, -14), today];
    case 'month':
      return [monthStart, today];
    case 'lastMonth': {
      const end = addDays(monthStart, -1);
      return [`${end.slice(0, 7)}-01`, end];
    }
    case 'last6Months':
      return [monthsBack(6), today];
    case 'lastYear':
      return [monthsBack(12), today];
    case 'all':
      return dates.reduce<[string, string]>(([from, to], date) => [date < from ? date : from, date > to ? date : to], [today, today]);
    case 'custom':
      return [custom.from, custom.to];
  }
}

/** `days` counts both ends, as the spreadsheet does. */
export function periodSummary(passes: Bucket[], from: string, to: string) {
  // Arithmetic over the passes: walking the calendar would cost a step per day of the range.
  const days = from <= to ? daysBetween(from, to) + 1 : 0;
  const studied = new Set<string>();
  let total = 0;
  let correct = 0;
  for (const pass of passes) {
    if (pass.date < from || pass.date > to) continue;
    total += pass.total;
    correct += pass.correct;
    if (pass.total > 0) studied.add(pass.date);
  }
  return {
    days,
    daysStudied: studied.size,
    total,
    correct,
    accuracy: accuracy(correct, total),
    perDay: days ? total / days : 0,
    perWeek: days ? (total / days) * 7 : 0,
  };
}

/** Reviews still to be done on each of the `days` days starting today. */
export function upcomingReviews(topics: QuestionTopic[], today: string, days: number, gaps: number[]) {
  const list = Array.from({ length: days }, (_, i) => ({ date: addDays(today, i), count: 0 }));
  const byDate = new Map(list.map((entry) => [entry.date, entry]));
  topics.forEach((topic) => {
    const dates = openDates(topic.rounds, today, gaps);
    topic.rounds.forEach((round, i) => {
      const entry = i > 0 && round.total === null && dates[i] !== null ? byDate.get(dates[i]!) : undefined;
      if (entry) entry.count++;
    });
  });
  return list;
}

/** One entry per subject of the cycle, in its order, then the topics without one. */
export function bySubject(subjects: Subject[], topics: QuestionTopic[], today: string, gaps: number[], extra: PracticeResult[] = []) {
  const named = subjects.filter(isActive);
  // One pass over the ledger, not one per subject.
  const membersOf = new Map(named.map((s) => [s.id, [] as QuestionTopic[]]));
  const orphans: QuestionTopic[] = [];
  for (const topic of topics) (membersOf.get(topic.subject_id!) ?? orphans).push(topic);
  // Session results that name no topic.
  const looseOf = new Map<number | null, { total: number; correct: number }>();
  for (const { topicId, subjectId, total, correct } of extra) {
    if (topicId !== null) continue;
    const id = membersOf.has(subjectId!) ? subjectId : null;
    const sum = looseOf.get(id) ?? { total: 0, correct: 0 };
    looseOf.set(id, { total: sum.total + total, correct: sum.correct + correct });
  }
  const groups = [
    ...named.map((s) => ({ id: s.id as number | null, name: s.name, members: membersOf.get(s.id)! })),
    ...(orphans.length || looseOf.has(null) ? [{ id: null, name: common.noSubject, members: orphans }] : []),
  ];
  return groups.map(({ id, name, members }) => {
    const totals = members.map(topicTotals);
    const loose = looseOf.get(id) ?? { total: 0, correct: 0 };
    const total = totals.reduce((sum, t) => sum + t.total, loose.total);
    const correct = totals.reduce((sum, t) => sum + t.correct, loose.correct);
    return {
      id,
      name,
      /** The topics counted here. */
      members,
      /** Session results with no topic, also counted here. */
      loose: { ...loose, accuracy: accuracy(loose.correct, loose.total) },
      topics: members.length,
      studied: members.filter((m) => m.rounds.some((r) => r.total !== null)).length,
      late: members.filter((m) => topicStatus(m, today, gaps) === 'late').length,
      total,
      correct,
      accuracy: accuracy(correct, total),
    };
  });
}

/** Questions of each subject from `from` to `to`, the most practised first. Subjects with none are left out. */
export function periodBySubject(subjects: Subject[], topics: QuestionTopic[], gaps: number[], extra: PracticeResult[], from: string, to: string) {
  const named = new Map(subjects.filter(isActive).map((s) => [s.id, s]));
  const groups = new Map<number | null, { topics: QuestionTopic[]; extra: PracticeResult[] }>();
  const groupOf = (subjectId: number | null) => {
    const id = subjectId !== null && named.has(subjectId) ? subjectId : null;
    let group = groups.get(id);
    if (!group) groups.set(id, (group = { topics: [], extra: [] }));
    return group;
  };
  for (const topic of topics) groupOf(topic.subject_id).topics.push(topic);
  for (const result of extra) groupOf(result.subjectId).extra.push(result);
  return [...groups]
    .map(([id, group]) => {
      const subject = id === null ? undefined : named.get(id);
      const { total, correct } = periodSummary(datedPasses(group.topics, gaps, group.extra).dated, from, to);
      return { id, name: subject?.name ?? common.noSubject, target: subject?.accuracy_target ?? null, total, correct };
    })
    .filter((row) => row.total > 0)
    .sort((a, b) => b.total - a.total);
}

/** By share of correct answers, either way round. What has none comes last both ways; ties keep their order. */
export function byAccuracy<T>(list: T[], accuracyOf: (item: T) => number | null, worstFirst: boolean): T[] {
  const way = worstFirst ? 1 : -1;
  return list
    .map((item) => ({ item, ratio: accuracyOf(item) }))
    .sort((a, b) => Number(a.ratio === null) - Number(b.ratio === null) || way * ((a.ratio ?? 0) - (b.ratio ?? 0)))
    .map(({ item }) => item);
}
