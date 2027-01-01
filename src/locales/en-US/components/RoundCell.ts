export default {
  late: 'Late',
  today: 'Today',
  inDays: (n: number) => `in ${n} d`,
  name: (pass: string, topic: string) => `${pass} of ${topic}`,
  integers: 'Use whole numbers only, zero or more.',
  missingTotal: 'The number of questions is missing.',
  missingCorrect: 'The number of correct answers is missing.',
  tooMany: 'Correct answers can’t exceed the number of questions.',
  record: 'Record',
  noDate: 'no date',
  score: (correct: number | null, total: number | null) => `${correct} of ${total} correct`,
  dateOf: (name: string) => `${name}: date`,
};
