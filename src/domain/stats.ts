import type { QuestionTopic } from '../db/types';
import { accuracy, addDays, dueDates, topicStatus, topicTotals } from './questions';

export interface Bucket {
  /** The day, or the Monday that opens the week. */
  date: string;
  total: number;
  correct: number;
}

/** Every pass with results, on its date. Passes of topics that have no date come out as `undated`. */
export function datedPasses(topics: QuestionTopic[]) {
  const dated: Bucket[] = [];
  let undated = 0;
  topics.forEach((topic) => {
    const dates = dueDates(topic.rounds);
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

/** One bucket per day or week from `from` to `to`, both included, empty ones too. */
export function series(passes: Bucket[], from: string, to: string, unit: 'day' | 'week'): Bucket[] {
  const keyOf = unit === 'day' ? (d: string) => d : mondayOf;
  const buckets = new Map<string, Bucket>();
  for (let date = keyOf(from); date <= to; date = addDays(date, unit === 'day' ? 1 : 7)) {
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

/** `days` counts both ends, as the spreadsheet does. */
export function periodSummary(passes: Bucket[], from: string, to: string) {
  const daily = series(passes, from, to, 'day');
  const total = daily.reduce((sum, b) => sum + b.total, 0);
  const correct = daily.reduce((sum, b) => sum + b.correct, 0);
  return {
    days: daily.length,
    daysStudied: daily.filter((b) => b.total > 0).length,
    total,
    correct,
    accuracy: accuracy(correct, total),
    perDay: daily.length ? total / daily.length : 0,
    perWeek: daily.length ? (total / daily.length) * 7 : 0,
  };
}

/** Reviews still to be done on each of the `days` days starting today. */
export function upcomingReviews(topics: QuestionTopic[], today: string, days: number) {
  const list = Array.from({ length: days }, (_, i) => ({ date: addDays(today, i), count: 0 }));
  const byDate = new Map(list.map((entry) => [entry.date, entry]));
  topics.forEach((topic) => {
    const dates = dueDates(topic.rounds);
    topic.rounds.forEach((round, i) => {
      const entry = i > 0 && round.total === null && dates[i] !== null ? byDate.get(dates[i]!) : undefined;
      if (entry) entry.count++;
    });
  });
  return list;
}

export function byArea(topics: QuestionTopic[], today: string) {
  const groups = new Map<string, QuestionTopic[]>();
  topics.forEach((topic) => groups.set(topic.area, [...(groups.get(topic.area) ?? []), topic]));
  return [...groups]
    .sort(([a], [b]) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b, 'pt-BR')))
    .map(([area, members]) => {
      const totals = members.map(topicTotals);
      const total = totals.reduce((sum, t) => sum + t.total, 0);
      const correct = totals.reduce((sum, t) => sum + t.correct, 0);
      return {
        area,
        topics: members.length,
        studied: members.filter((m) => m.rounds.some((r) => r.total !== null)).length,
        late: members.filter((m) => topicStatus(m, today) === 'late').length,
        total,
        correct,
        accuracy: accuracy(correct, total),
      };
    });
}
