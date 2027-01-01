export default {
  priority: (value: string) => `${value} priority`,
  totals: (done: string, target: number, correct: string) => `${done} of ${target} questions · ${correct} correct`,
  noDate: 'no date',
  sessions: 'Sessions',
};
