import type en from '../../en-US/components/RoundCell';

const pt: typeof en = {
  late: 'Atrasado',
  today: 'Hoje',
  inDays: (n: number) => `em ${n} d`,
  name: (pass: string, topic: string) => `${pass} de ${topic}`,
  integers: 'Use apenas números inteiros, a partir de zero.',
  missingTotal: 'Falta o total de questões.',
  missingCorrect: 'Falta o número de acertos.',
  tooMany: 'Os acertos não podem passar do total de questões.',
  record: 'Lançar',
  noDate: 'sem data',
  score: (correct: number | null, total: number | null) => `${correct} de ${total} acertos`,
  dateOf: (name: string) => `${name}: data`,
};

export default pt;
