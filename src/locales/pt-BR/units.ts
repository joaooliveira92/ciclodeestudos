import type en from '../en-US/units';

const pt: typeof en = {
  hour: 'h',
  minute: 'min',
  points: 'pts',
  versus: 'vs',
  duration: (hours: number, minutes: number) => `${hours}h ${String(minutes).padStart(2, '0')}m`,
  compact: (hours: number, minutes: string) => `${hours}h${minutes}`,
  compactMinutes: (minutes: number) => `${minutes}m`,
};

export default pt;
