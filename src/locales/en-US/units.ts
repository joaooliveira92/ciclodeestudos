/** Unit symbols and the way a duration is put together. Numbers arrive already formatted. */
export default {
  hour: 'h',
  minute: 'min',
  points: 'pts',
  versus: 'vs',
  /** "1h 15m" */
  duration: (hours: number, minutes: number) => `${hours}h ${String(minutes).padStart(2, '0')}m`,
  /** Short enough for a day cell on a phone: "1h15". */
  compact: (hours: number, minutes: string) => `${hours}h${minutes}`,
  compactMinutes: (minutes: number) => `${minutes}m`,
};
