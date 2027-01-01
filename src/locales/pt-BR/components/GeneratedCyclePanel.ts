import type en from '../../en-US/components/GeneratedCyclePanel';

const pt: typeof en = {
  clamped: (min, max) => `O pré-edital mantém as matérias próximas: a ênfase conta de ${min}x a ${max}x.`,
  result: 'Resultado',
  title: 'Seu ciclo',
  countTip: 'Quantidade informada em Duração do Ciclo',
  of: 'de',
  filled: 'disciplinas preenchidas',
  emptyTitle: 'Seu ciclo está vazio',
  emptyText: 'Cadastre as disciplinas e elas aparecem aqui, com o tempo de cada uma.',
  allocated: 'Total alocado',
  length: 'Duração do Ciclo',
  differenceTip: 'Total alocado menos a duração do Ciclo',
  difference: 'Diferença',
  shortAverage: (min: number) => `Blocos abaixo de ${min} min.`,
  addHours: (hours: string) => `Aumente a disponibilidade para ${hours} h por semana`,
  orFewer: (count: number) => ` ou deixe até ${count} ${count === 1 ? 'disciplina' : 'disciplinas'} no ciclo`,
  shortSubjects: (min: number, names: string) => `Blocos abaixo de ${min} min: ${names}.`,
  raiseEmphasis: (value: string) => `Aumente a ênfase para pelo menos ${value}x.`,
  setHours: (hours: string) => `Passar para ${hours} h por semana`,
  setEmphasis: (value: string) => `Aumentar para ${value}x`,
  hoursSet: (hours: string) => `Disponibilidade aumentada para ${hours} h por semana`,
  emphasisSet: (value: string) => `Ênfase aumentada para ${value}x`,
  undo: 'Desfazer',
};

export default pt;
