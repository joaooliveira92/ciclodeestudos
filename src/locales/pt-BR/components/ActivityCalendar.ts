import type en from '../../en-US/components/ActivityCalendar';

const pt: typeof en = {
  activities: 'Atividades',
  focusTime: 'Tempo de foco',
  efficiency: 'Eficiência',
  pauses: 'Pausas',
  title: 'Calendário',
  previous: 'Mês anterior',
  next: 'Próximo mês',
  none: 'sem atividades',
  noneThisMonth: 'Nenhuma atividade neste mês.',
  thisMonth: (time: string) => `${time} neste mês.`,
  recent: 'Recentes',
  history: 'Ver histórico',
  noneAtAll: 'Nenhuma atividade registrada.',
  recentList: 'Atividades recentes',
  noneThisDay: 'Nenhuma atividade neste dia.',
};

export default pt;
