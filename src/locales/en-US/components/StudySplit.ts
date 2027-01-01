export default {
  target: (theory: number, questions: number) => `Aim: ${theory}% theory, ${questions}% questions.`,
  actual: (days: number, theory: number, questions: number) => `Last ${days} days: ${theory}% / ${questions}%.`,
  nothing: (days: number) => `No sessions in the last ${days} days.`,
  next: { theory: 'Do theory next.', questions: 'Do questions next.' },
};
