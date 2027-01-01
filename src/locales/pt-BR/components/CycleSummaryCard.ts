import type en from '../../en-US/components/CycleSummaryCard';

const pt: typeof en = {
  title: 'Duração do Ciclo',
  weekly: 'Horas de estudo por semana',
  hour: ['hora', 'horas'] as [string, string],
  total: 'Duração total do Ciclo',
  divisor: (value: string) => `horas semanais ÷ ${value}`,
  blockSum: 'soma dos blocos',
  totalMinutes: 'Duração total em min',
  minute: ['minuto', 'minutos'] as [string, string],
  count: 'Qtde de disciplinas do Ciclo',
  followingPlan: 'Segue as matérias ativas do plano',
  following: 'Acompanhando as disciplinas cadastradas',
  average: 'Tempo médio para cada disciplina',
  register: 'Cadastre as disciplinas ou informe a quantidade',
  ideal: (min: number, max: number) => `Faixa ideal: ${min}–${max} min/ciclo`,
};

export default pt;
