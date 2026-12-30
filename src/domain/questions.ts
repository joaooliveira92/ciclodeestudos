import { ROUND_COUNT, type Priority, type QuestionTopic, type Round } from '../db/types';

export const PRIORITY_LABELS: Record<Priority, string> = { alta: 'Alta', media: 'Média', baixa: 'Baixa' };

/** Sort key: higher means more urgent. */
export const PRIORITY_RANK: Record<Priority, number> = { alta: 3, media: 2, baixa: 1 };

/** Questions to aim for, by priority. Without one, a topic counts as low. */
export const targetFor = (priority: Priority | null) => (priority === 'alta' ? 100 : priority === 'media' ? 50 : 30);

export const ROUND_LABELS = ['Estudo', 'R1', 'R2', 'R3', 'R4'];

/** Days from the previous pass's due date to each review. */
const GAPS = [0, 1, 7, 30, 40];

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

/** Due date of each pass: the one set by hand, or counted from the pass before. */
export function dueDates(rounds: Round[]): (string | null)[] {
  const dates: (string | null)[] = [rounds[0].date];
  for (let i = 1; i < ROUND_COUNT; i++) {
    const previous = dates[i - 1];
    dates.push(rounds[i].date ?? (previous === null ? null : addDays(previous, GAPS[i])));
  }
  return dates;
}

export type RoundStatus = 'done' | 'late' | 'today' | 'upcoming' | 'unscheduled';

export function roundStatus(round: Round, due: string | null, today: string): RoundStatus {
  if (round.total !== null) return 'done';
  if (due === null) return 'unscheduled';
  return due < today ? 'late' : due === today ? 'today' : 'upcoming';
}

export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** Statuses of the reviews R1 to R4 (the first study is not a review). */
export function reviewStatuses(topic: QuestionTopic, today: string): RoundStatus[] {
  const due = dueDates(topic.rounds);
  return topic.rounds.slice(1).map((round, i) => roundStatus(round, due[i + 1], today));
}

export type TopicStatus = 'late' | 'today' | 'ok';

export function topicStatus(topic: QuestionTopic, today: string): TopicStatus {
  const statuses = reviewStatuses(topic, today);
  return statuses.includes('late') ? 'late' : statuses.includes('today') ? 'today' : 'ok';
}

/** Share of correct answers, or null before any question is answered. */
export const accuracy = (correct: number, total: number) => (total > 0 ? correct / total : null);

export const accuracyTone = (ratio: number | null) =>
  ratio === null ? '' : ratio > 0.85 ? 'text-ok' : ratio >= 0.7 ? 'text-caution' : 'text-danger';

const percent = (digits: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'percent', minimumFractionDigits: digits, maximumFractionDigits: digits });
const oneDigit = percent(1);
const twoDigits = percent(2);

export function formatAccuracy(ratio: number | null, digits: 1 | 2 = 1): string {
  return ratio === null ? '—' : (digits === 1 ? oneDigit : twoDigits).format(ratio);
}

function addUp(rounds: Round[]) {
  const total = rounds.reduce((sum, r) => sum + (r.total ?? 0), 0);
  const correct = rounds.reduce((sum, r) => sum + (r.correct ?? 0), 0);
  return { total, correct, accuracy: accuracy(correct, total) };
}

/** All passes over one topic. */
export const topicTotals = (topic: QuestionTopic) => addUp(topic.rounds);

/** Totals over the given rows. Ratios weigh every question equally, not every topic. */
export function summarize(rows: QuestionTopic[], today: string) {
  const statuses = rows.flatMap((row) => reviewStatuses(row, today));
  return {
    ...addUp(rows.flatMap((row) => row.rounds)),
    topics: rows.length,
    studied: rows.filter((row) => row.rounds.some((r) => r.total !== null)).length,
    late: statuses.filter((s) => s === 'late').length,
    today: statuses.filter((s) => s === 'today').length,
    byRound: Array.from({ length: ROUND_COUNT }, (_, i) => addUp(rows.map((row) => row.rounds[i]))),
  };
}
