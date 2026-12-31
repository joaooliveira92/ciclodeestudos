/** Mock exams: what may be stored, and how they read over time. */
import { MAX_NOTES_LENGTH, MAX_TITLE_LENGTH, type MockExam, type MockExamInput } from '../db/types';
import type { PracticeResult } from './practice';
import { messages } from '../i18n/locale';

const msg = messages(
  {
    title: 'Informe o título.',
    titleLength: (max: number) => `O título vai até ${max} caracteres.`,
    notesLength: (max: number) => `As anotações vão até ${max} caracteres.`,
    score: 'Informe a nota como um número.',
    integers: 'Use apenas números inteiros, a partir de zero.',
    atLeastOne: 'Cada total de exercícios precisa ser pelo menos 1.',
    tooManyCorrect: 'Os acertos não podem passar dos exercícios feitos.',
    repeated: 'Cada disciplina aparece uma vez só.',
    sumDone: 'As disciplinas somam mais exercícios que o simulado.',
    sumCorrect: 'As disciplinas somam mais acertos que o simulado.',
    sumWrong: 'As disciplinas somam mais erros que o simulado.',
  },
  {
    title: 'Enter a title.',
    titleLength: (max: number) => `The title can have up to ${max} characters.`,
    notesLength: (max: number) => `Notes can have up to ${max} characters.`,
    score: 'Enter the score as a number.',
    integers: 'Use whole numbers only, zero or more.',
    atLeastOne: 'Each number of questions must be at least 1.',
    tooManyCorrect: 'Correct answers can’t exceed the questions done.',
    repeated: 'Each subject appears only once.',
    sumDone: 'The subjects add up to more questions than the mock exam.',
    sumCorrect: 'The subjects add up to more correct answers than the mock exam.',
    sumWrong: 'The subjects add up to more wrong answers than the mock exam.',
  },
);

const whole = (n: number) => Number.isSafeInteger(n) && n >= 0;
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

/** Why an exam can't be stored, or nothing. The screen and the database ask the same. */
export function mockProblem({ title, total, correct, score, notes, results }: MockExamInput): string {
  if (!title.trim()) return msg.title;
  if (title.length > MAX_TITLE_LENGTH) return msg.titleLength(MAX_TITLE_LENGTH);
  if (notes.length > MAX_NOTES_LENGTH) return msg.notesLength(MAX_NOTES_LENGTH);
  if (score !== null && !Number.isFinite(score)) return msg.score;
  if (![total, correct, ...results.flatMap((r) => [r.total, r.correct])].every(whole)) {
    return msg.integers;
  }
  if (total < 1 || results.some((r) => r.total < 1)) return msg.atLeastOne;
  if (correct > total || results.some((r) => r.correct > r.total)) return msg.tooManyCorrect;
  const subjects = results.flatMap((r) => (r.subjectId === null ? [] : [r.subjectId]));
  if (new Set(subjects).size < subjects.length) return msg.repeated;
  const done = sum(results.map((r) => r.total));
  const right = sum(results.map((r) => r.correct));
  if (done > total) return msg.sumDone;
  if (right > correct) return msg.sumCorrect;
  if (done - right > total - correct) return msg.sumWrong;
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
