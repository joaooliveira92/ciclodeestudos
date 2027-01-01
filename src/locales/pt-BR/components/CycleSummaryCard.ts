import type en from '../../en-US/components/CycleSummaryCard';

const pt: typeof en = {
  step: 'Etapas 2 e 3',
  title: 'Duração do Ciclo',
  weekly: 'Horas de estudo por semana',
  hour: ['hora', 'horas'] as [string, string],
  total: 'Duração total do Ciclo',
  divisor: (value: string) => `divisor ${value} fixo`,
  totalMinutes: 'Duração total em min',
  minute: ['minuto', 'minutos'] as [string, string],
  count: 'Qtde de disciplinas do Ciclo',
  following: 'Acompanhando as disciplinas cadastradas',
  average: 'Tempo médio para cada disciplina',
  register: 'Cadastre as disciplinas ou informe a quantidade',
  ideal: (min: number, max: number) => `Faixa ideal: ${min}–${max} min/ciclo`,
  shortAverage: (min: number) => `Blocos abaixo de ${min} min.`,
  addHours: (hours: string) => `Aumente a disponibilidade para ${hours} h por semana`,
  orFewer: (count: number) => ` ou deixe até ${count} ${count === 1 ? 'disciplina' : 'disciplinas'} no ciclo`,
  shortSubjects: (min: number, names: string) => `Blocos abaixo de ${min} min: ${names}.`,
  raiseEmphasis: (value: string) => `Aumente a ênfase para pelo menos ${value}x.`,
};

export default pt;
