import type en from '../../en-US/components/AvailabilityMonth';

const pt: typeof en = { off: 'Folga', chip: 'dd/MM',
  labels: {
    addEvent: 'Adicionar evento',
    allDay: 'Dia inteiro',
    continues: 'continua',
    more: (count: number) => `+${count} mais`,
    week: (week: number) => `S${week}`,
  },
};

export default pt;
