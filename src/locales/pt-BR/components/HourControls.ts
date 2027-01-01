import type en from '../../en-US/components/HourControls';

const pt: typeof en = {
  less: (name: string) => `Menos meia hora em ${name}`,
  hours: (name: string) => `Horas em ${name}`,
  more: (name: string) => `Mais meia hora em ${name}`,
};

export default pt;
