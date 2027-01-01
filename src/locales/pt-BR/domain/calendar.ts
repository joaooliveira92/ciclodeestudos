import type en from '../../en-US/domain/calendar';

const pt: typeof en = {
  week: (from: string, to: string, year: string) => `${from} a ${to} de ${year}`,
  everyWeekday: [
    'todas as segundas-feiras',
    'todas as terças-feiras',
    'todas as quartas-feiras',
    'todas as quintas-feiras',
    'todas as sextas-feiras',
    'todos os sábados',
    'todos os domingos',
  ],
  weekdays: ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'],
  weekdaysShort: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'],
};

export default pt;
