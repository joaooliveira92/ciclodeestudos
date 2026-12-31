/** Mock exams: what may be stored, and how they read over time. */
import { MAX_NOTES_LENGTH, MAX_TITLE_LENGTH, type MockExam, type MockExamInput } from '../db/types';
import type { PracticeResult } from './practice';

const whole = (n: number) => Number.isSafeInteger(n) && n >= 0;
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

/** Why an exam can't be stored, or nothing. The screen and the database ask the same. */
export function mockProblem({ title, total, correct, score, notes, results }: MockExamInput): string {
  if (!title.trim()) return 'Informe o título.';
  if (title.length > MAX_TITLE_LENGTH) return `O título vai até ${MAX_TITLE_LENGTH} caracteres.`;
  if (notes.length > MAX_NOTES_LENGTH) return `As anotações vão até ${MAX_NOTES_LENGTH} caracteres.`;
  if (score !== null && !Number.isFinite(score)) return 'Informe a nota como um número.';
  if (![total, correct, ...results.flatMap((r) => [r.total, r.correct])].every(whole)) {
    return 'Use apenas números inteiros, a partir de zero.';
  }
  if (total < 1 || results.some((r) => r.total < 1)) return 'Cada total de exercícios precisa ser pelo menos 1.';
  if (correct > total || results.some((r) => r.correct > r.total)) return 'Os acertos não podem passar dos exercícios feitos.';
  const subjects = results.flatMap((r) => (r.subjectId === null ? [] : [r.subjectId]));
  if (new Set(subjects).size < subjects.length) return 'Cada disciplina aparece uma vez só.';
  const done = sum(results.map((r) => r.total));
  const right = sum(results.map((r) => r.correct));
  if (done > total) return 'As disciplinas somam mais exercícios que o simulado.';
  if (right > correct) return 'As disciplinas somam mais acertos que o simulado.';
  if (done - right > total - correct) return 'As disciplinas somam mais erros que o simulado.';
  return '';
}

/** Each subject's share, as results dated on the exam. */
export const mockResults = (exams: MockExam[]): PracticeResult[] =>
  exams.flatMap(({ date, results }) =>
    results.map((r) => ({ date, total: r.total, correct: r.correct, subjectId: r.subject_id, topicId: null })),
  );

/** In the order given, oldest first, with the change in percentage points from the one before. */
export function evolution(exams: MockExam[]) {
  return exams.map((exam, i) => {
    const ratio = exam.correct / exam.total;
    const previous = exams[i - 1];
    return { exam, ratio, change: previous ? (ratio - previous.correct / previous.total) * 100 : null };
  });
}
