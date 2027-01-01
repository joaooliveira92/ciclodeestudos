export default {
  ring: 'The study cycle as a ring',
  order: 'Order of study',
  perCycle: 'per cycle',
  subjects: (n: number): string => (n === 1 ? 'subject' : 'subjects'),
  empty: 'Add a subject to see the cycle.',
};
