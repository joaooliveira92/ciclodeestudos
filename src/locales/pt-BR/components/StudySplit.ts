import type en from '../../en-US/components/StudySplit';

const pt: typeof en = {
  target: (theory, questions) => `Meta: ${theory}% teoria, ${questions}% questões.`,
  actual: (days, theory, questions) => `Últimos ${days} dias: ${theory}% / ${questions}%.`,
  nothing: (days) => `Nenhuma sessão nos últimos ${days} dias.`,
  review: (points) => `O acerto não está melhorando: ${points} pontos voltaram para a teoria, para revisão.`,
  weak: (topics) => `Revise primeiro: ${topics}.`,
  next: { theory: 'Agora, teoria.', questions: 'Agora, questões.' },
};

export default pt;
