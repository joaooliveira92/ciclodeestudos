import type en from '../../en-US/components/CycleRing';

const pt: typeof en = {
  ring: 'O ciclo de estudos em círculo',
  order: 'Ordem de estudo',
  perCycle: 'por ciclo',
  subjects: (n: number) => (n === 1 ? 'disciplina' : 'disciplinas'),
  empty: 'Adicione uma disciplina para ver o ciclo.',
};

export default pt;
