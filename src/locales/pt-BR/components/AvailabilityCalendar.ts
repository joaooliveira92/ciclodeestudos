import type en from '../../en-US/components/AvailabilityCalendar';

const pt: typeof en = {
  views: { day: 'Dia', week: 'Semana', month: 'Mês' },
  today: ', hoje',
  hour: 'hora líquida',
  hours: 'horas líquidas',
  presets: 'Atalhos de horas',
  inMonth: 'no mês',
  inWeek: 'na semana',
  title: 'Disponibilidade',
  collapse: 'Recolher calendário',
  collapseTip: 'Recolher',
  view: 'Visualização',
  previous: 'Período anterior',
  todayButton: 'Hoje',
  next: 'Próximo período',
  appliesTo: (weekdays: string) => `A alteração vale para ${weekdays}.`,
  repeats: 'As horas se repetem toda semana.',
};

export default pt;
