import type en from '../../en-US/components/CycleSummaryCard';

const pt: typeof en = {
  title: 'Duração do Ciclo',
  total: 'Um ciclo',
  perWeek: (times: string) => `cerca de ${times} vezes por semana`,
  divisor: (value: string) => `horas semanais ÷ ${value}`,
  stripEmpty: 'Suas disciplinas aparecem aqui',
  blockSum: 'soma dos blocos',
  count: 'Qtde de disciplinas do Ciclo',
  followingPlan: 'Segue as matérias ativas do plano',
  following: 'Acompanhando as disciplinas cadastradas',
  sprintCount: 'Sem uso após o edital: as matérias do ciclo o dividem',
  average: 'Tempo médio para cada disciplina',
  register: 'Cadastre as disciplinas ou informe a quantidade',
  ideal: (min: number, max: number) => `Faixa ideal: ${min}–${max} min/ciclo`,
};

export default pt;
