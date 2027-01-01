import type en from '../../en-US/components/AvailabilityPanel';

const pt: typeof en = {
  step: 'Etapa 1',
  title: 'Disponibilidade semanal',
  net: 'líquidas',
  calendar: 'Calendário',
  today: (day: string) => `${day}, hoje`,
  netHours: (day: string) => `Horas líq. de ${day}`,
  actions: 'Ações',
  actionsLabel: 'Ações da disponibilidade',
  toWeekdays: 'Copiar para dias úteis',
  toAllDays: 'Copiar para todos os dias',
  rest: 'Dia de descanso',
  openCalendar: 'Abrir calendário',
  clearWeek: 'Zerar semana',
  onWeekdays: (hours: string) => `${hours} de segunda a sexta`,
  onAllDays: (hours: string) => `${hours} em todos os dias`,
  dayOff: (day: string) => `${day} sem estudo`,
  weekCleared: 'Semana zerada',
  undo: 'Desfazer',
};

export default pt;
