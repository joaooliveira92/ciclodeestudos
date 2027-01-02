import { DEFAULT_ACCURACY_TARGET, MAX_REVIEWS, ROUND_COUNT, type Priority, type QuestionTopic, type Round } from '../db/types';
import { formatDate } from './date';
import { localized, messages } from '../i18n/locale';
import en from '../locales/en-US/domain/questions';
import pt from '../locales/pt-BR/domain/questions';

const msg = messages(en, pt);

export const priorityLabels = (): Record<Priority, string> => msg.priorities;

/** Sort key: higher means more urgent. */
export const PRIORITY_RANK: Record<Priority, number> = { high: 3, medium: 2, low: 1 };

/** Questions to aim for, by priority. Without one, a topic counts as low. */
export const targetFor = (priority: Priority | null) => (priority === 'high' ? 100 : priority === 'medium' ? 50 : 30);

export const roundLabels = () => [msg.study, ...Array.from({ length: MAX_REVIEWS }, (_, i) => `R${i + 1}`)];

/** Passes worth showing: those the schedule asks for, and any with results from a longer schedule. */
export function passCount(topics: QuestionTopic[], gaps: number[]) {
  // Without a schedule only the first study has a place of its own.
  if (gaps.length === 0) return 1;
  let count = gaps.length + 1;
  for (const { rounds } of topics) {
    for (let i = rounds.length - 1; i >= count; i--) if (rounds[i].total !== null) count = i + 1;
  }
  return count;
}

const shifted = new Map<string, string>();

/** Remembered, because a large ledger asks for the same few dates thousands of times per render. */
export function addDays(iso: string, days: number): string {
  const key = `${iso}+${days}`;
  let result = shifted.get(key);
  if (result === undefined) {
    const date = new Date(`${iso}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + days);
    result = date.toISOString().slice(0, 10);
    if (shifted.size >= 100_000) shifted.clear();
    shifted.set(key, result);
  }
  return result;
}

/**
 * Due date of each pass: the one set by hand, or counted from the pass before. `gaps` holds the days
 * before each review. Past the last of them nothing is due, and only finished passes keep a date.
 */
export function dueDates(rounds: Round[], gaps: number[]): (string | null)[] {
  const dates: (string | null)[] = [rounds[0].date];
  for (let i = 1; i < ROUND_COUNT; i++) {
    const previous = dates[i - 1];
    if (i > gaps.length) dates.push(rounds[i].total === null ? null : rounds[i].date);
    else dates.push(rounds[i].date ?? (previous === null ? null : addDays(previous, gaps[i - 1])));
  }
  return dates;
}

/**
 * The due dates that can be acted on or planned for. A review counts from the one before it, so past
 * an overdue one the later ones have no date yet, only one set by hand that is still to come.
 */
export function openDates(rounds: Round[], today: string, gaps: number[]): (string | null)[] {
  let overdue = false;
  return dueDates(rounds, gaps).map((date, i) => {
    // A result, even after a skipped review, is something real to count from again.
    if (i === 0 || rounds[i].total !== null) {
      overdue = false;
      return date;
    }
    if (overdue) return rounds[i].date !== null && rounds[i].date! > today ? rounds[i].date : null;
    overdue = date !== null && date < today;
    return date;
  });
}

/** Passes due before the one they follow. */
const outOfOrder = (due: (string | null)[]) =>
  due.flatMap((date, i) => (i > 0 && date !== null && due[i - 1] !== null && date < due[i - 1]! ? [i] : []));

/** Finished passes dated after `today`. */
const inFuture = (rounds: Round[], due: (string | null)[], today: string) =>
  due.flatMap((date, i) => (rounds[i].total !== null && date !== null && date > today ? [i] : []));

/**
 * What to store when pass `index` becomes `round`, or why it can't be. A finished review always gets
 * a date: the scheduled one if it has arrived, otherwise today. Only problems the change itself
 * brings are refused, so a topic already out of order can still be corrected.
 */
export function checkRound(
  rounds: Round[],
  index: number,
  round: Round,
  today: string,
  gaps: number[],
): { round: Round } | { error: string } {
  let saved = round;
  if (index > 0 && round.total !== null && round.date === null) {
    const scheduled = dueDates(rounds.map((r, i) => (i === index ? { ...r, date: null } : r)), gaps)[index];
    saved = { ...round, date: scheduled !== null && scheduled < today ? scheduled : today };
  }
  const next = rounds.map((r, i) => (i === index ? saved : r));
  const before = dueDates(rounds, gaps);
  const after = dueDates(next, gaps);

  const wasFuture = inFuture(rounds, before, today);
  const future = inFuture(next, after, today).find((i) => !wasFuture.includes(i));
  if (future !== undefined) return { error: msg.futureDate(roundLabels()[future]) };

  const wasWrong = outOfOrder(before);
  const wrong = outOfOrder(after).find((i) => !wasWrong.includes(i));
  if (wrong !== undefined) {
    const at = (i: number) => `${roundLabels()[i]} (${formatDate(after[i])})`;
    return { error: msg.outOfOrder(at(wrong), at(wrong - 1)) };
  }
  return { round: saved };
}

/**
 * The pass a topic's session on `date` does, if any: the first study of a topic with nothing on its
 * passes (or, with questions to put there, one dated that day and still without results), otherwise
 * the review due by then.
 */
export function sessionPass(rounds: Round[], date: string, answered: boolean, gaps: number[]): number | null {
  if (rounds.every((r) => r.date === null && r.total === null)) return 0;
  if (answered && rounds[0].total === null && rounds[0].date === date) return 0;
  const due = dueDates(rounds, gaps);
  const index = gaps.findIndex((_, i) => rounds[i + 1].total === null && due[i + 1] !== null && due[i + 1]! <= date) + 1;
  // Not one that would end up out of order with the passes around it.
  return index > 0 && 'round' in checkRound(rounds, index, { date, total: 0, correct: 0 }, date, gaps) ? index : null;
}

export type RoundStatus = 'done' | 'late' | 'today' | 'upcoming' | 'unscheduled';

export function roundStatus(round: Round, due: string | null, today: string): RoundStatus {
  if (round.total !== null) return 'done';
  if (due === null) return 'unscheduled';
  return due < today ? 'late' : due === today ? 'today' : 'upcoming';
}

export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** Statuses of the reviews (the first study is not one). */
export function reviewStatuses(topic: QuestionTopic, today: string, gaps: number[]): RoundStatus[] {
  const due = openDates(topic.rounds, today, gaps);
  return topic.rounds.slice(1).map((round, i) => roundStatus(round, due[i + 1], today));
}

export type TopicStatus = 'late' | 'today' | 'ok';

export function topicStatus(topic: QuestionTopic, today: string, gaps: number[]): TopicStatus {
  const statuses = reviewStatuses(topic, today, gaps);
  return statuses.includes('late') ? 'late' : statuses.includes('today') ? 'today' : 'ok';
}

/** Share of correct answers, or null before any question is answered. */
export const accuracy = (correct: number, total: number) => (total > 0 ? correct / total : null);

/** `net` is the scoring of boards such as Cebraspe: each wrong answer cancels a right one, so it can go below zero. */
export const SCORE_MODES = ['normal', 'net'] as const;
export type ScoreMode = (typeof SCORE_MODES)[number];
export const score = (correct: number, total: number, mode: ScoreMode) => accuracy(mode === 'net' ? 2 * correct - total : correct, total);

/** Fewer answers than this say too little to score, about one pass of the review schedule. */
export const MIN_PASS_SAMPLE = 10;

/** What stands in for the share of so few answers, uncolored: the counts themselves. Null from enough of them up. */
export const thinScore = (correct: number, total: number) => (total > 0 && total < MIN_PASS_SAMPLE ? `${correct}/${total}` : null);

/** Green from the target up, amber within 15 points below it. */
export const accuracyTone = (ratio: number | null, target = DEFAULT_ACCURACY_TARGET) => {
  if (ratio === null) return '';
  // Against the rounding of a ratio such as 0.57 × 100.
  const percent = ratio * 100 + 1e-9;
  return percent >= target ? 'text-ok' : percent >= target - 15 ? 'text-caution' : 'text-danger';
};

const percent = localized((locale) => new Intl.NumberFormat(locale, { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 }));

export function formatAccuracy(ratio: number | null): string {
  return ratio === null ? '—' : percent().format(ratio);
}

function addUp(rounds: Round[]) {
  const total = rounds.reduce((sum, r) => sum + (r.total ?? 0), 0);
  const correct = rounds.reduce((sum, r) => sum + (r.correct ?? 0), 0);
  return { total, correct, accuracy: accuracy(correct, total) };
}

/** All passes over one topic, and what sessions added to it. */
export function topicTotals(topic: QuestionTopic) {
  const own = addUp(topic.rounds);
  if (!topic.sessions) return own;
  const total = own.total + topic.sessions.total;
  const correct = own.correct + topic.sessions.correct;
  return { total, correct, accuracy: accuracy(correct, total) };
}

/** Totals over the given rows. Ratios weigh every question equally, not every topic. */
export function summarize(rows: QuestionTopic[], today: string, gaps: number[]) {
  const statuses = rows.flatMap((row) => reviewStatuses(row, today, gaps));
  return {
    ...addUp(rows.flatMap((row) => [...row.rounds, { date: null, total: null, correct: null, ...row.sessions }])),
    topics: rows.length,
    studied: rows.filter((row) => row.rounds.some((r) => r.total !== null)).length,
    late: statuses.filter((s) => s === 'late').length,
    today: statuses.filter((s) => s === 'today').length,
    byRound: Array.from({ length: ROUND_COUNT }, (_, i) => addUp(rows.map((row) => row.rounds[i]))),
  };
}
