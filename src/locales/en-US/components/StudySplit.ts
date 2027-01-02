export default {
  target: (theory: number, questions: number) => `Aim: ${theory}% theory, ${questions}% questions.`,
  actual: (days: number, theory: number, questions: number) => `Last ${days} days: ${theory}% / ${questions}%.`,
  nothing: (days: number) => `No sessions in the last ${days} days.`,
  review: (points: number) => `Accuracy is not improving, so ${points} theory points are back for review.`,
  weak: (topics: string) => `Review first: ${topics}.`,
  next: { theory: 'Do theory next.', questions: 'Do questions next.' },
};
