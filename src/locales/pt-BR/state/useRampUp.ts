import type en from '../../en-US/state/useRampUp';

const pt: typeof en = {
  title: (week: number) => `Rampa de estudos: semana ${week}`,
  now: (hours: string) => `Sua meta agora é de ${hours} h por dia.`,
};

export default pt;
