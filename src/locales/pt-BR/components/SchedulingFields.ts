import type en from '../../en-US/components/SchedulingFields';

const pt: typeof en = {
  title: 'Estilo de divisão',
  modes: { proportional: 'Proporcional', fixed: 'Fixo', anchored: 'Base ajustável' },
  hints: {
    proportional: 'O ciclo é dividido pela ênfase de cada disciplina.',
    fixed: 'Todas as disciplinas têm o mesmo bloco.',
    anchored: 'Um bloco base, maior ou menor conforme a ênfase.',
  },
  block: 'Bloco base',
  other: 'Outro',
  custom: 'Bloco base em minutos',
};

export default pt;
