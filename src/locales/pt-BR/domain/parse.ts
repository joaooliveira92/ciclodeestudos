import type en from '../../en-US/domain/parse';

const pt: typeof en = {
  integers: 'Use apenas números inteiros, a partir de zero.',
  pages: (max: number) => `As páginas lidas vão de 0 a ${max}.`,
  missingTotal: 'Falta o total de exercícios feitos.',
  missingCorrect: 'Falta o número de acertos.',
  tooManyCorrect: 'Os acertos não podem passar dos exercícios feitos.',
};

export default pt;
