import type en from '../../en-US/components/AvailabilityPanel';

const pt: typeof en = {
  title: 'Disponibilidade semanal',
  net: 'líquidas',
  pace: (month: string, day: string) => `≈ ${month} por mês · ${day} por dia de estudo`,
  shapes: 'Começar com',
  shape: { weekdays: '2 h nos dias úteis', daily: '3 h todo dia', weekend: 'Foco no fim de semana' },
  studyOn: (day: string) => `Estudar em ${day}`,
  slider: (day: string) => `Arraste para definir ${day}`,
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
