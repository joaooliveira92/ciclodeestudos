import type en from '../../en-US/components/Tracking';

const pt: typeof en = {
  range: (from: string, to: string) => `${from} a ${to}`,
  views: { time: 'Tempo de estudo', timeline: 'Linha do tempo' },
  presets: { day: 'Por dia', week: 'Por semana', month: 'Por mês', year: 'Por ano', all: 'Total' },
  inverted: 'A data inicial é depois da final.',
  previous: 'Período anterior',
  next: 'Próximo período',
  inTotal: (time: string) => `${time} no total`,
  interval: 'Intervalo',
  custom: 'Customizar',
  from: 'Data inicial',
  to: 'Data final',
  update: 'Atualizar',
  emptyTitle: 'Sem tempo registrado',
  emptyText: 'Os gráficos saem do tempo que você registra.',
  units: { day: 'dia', week: 'semana', month: 'mês' },
  heads: { day: 'Dia', week: 'Semana', month: 'Mês' },
  others: 'Outras',
  nothing: 'Nenhum tempo registrado neste período.',
  view: 'Visualização',
  tracking: 'Acompanhamento',
  bySubject: 'Tempo por disciplina',
  question: (unit: string) => `Quanto se estudou de cada disciplina por ${unit}?`,
};

export default pt;
