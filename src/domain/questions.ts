import type { Priority, QuestionTopic } from '../db/types';

export const PRIORITY_LABELS: Record<Priority, string> = { alta: 'Alta', media: 'Média', baixa: 'Baixa' };

/** Sort key: higher means more urgent. */
export const PRIORITY_RANK: Record<Priority, number> = { alta: 3, media: 2, baixa: 1 };

/** Share of correct answers, or null before any question is answered. */
export const accuracy = (correct: number, total: number) => (total > 0 ? correct / total : null);

const percent = (digits: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'percent', minimumFractionDigits: digits, maximumFractionDigits: digits });
const oneDigit = percent(1);
const twoDigits = percent(2);

export function formatAccuracy(ratio: number | null, digits: 1 | 2 = 1): string {
  return ratio === null ? '—' : (digits === 1 ? oneDigit : twoDigits).format(ratio);
}

/** Totals over the given rows. The ratio weighs every question equally, not every topic. */
export function summarize(rows: QuestionTopic[]) {
  const total = rows.reduce((sum, row) => sum + row.questions_total, 0);
  const correct = rows.reduce((sum, row) => sum + row.questions_correct, 0);
  return {
    topics: rows.length,
    studied: rows.filter((row) => row.questions_total > 0).length,
    total,
    correct,
    accuracy: accuracy(correct, total),
  };
}
