export default {
  priorities: { high: 'High', medium: 'Medium', low: 'Low' },
  study: 'Study',
  futureDate: (pass: string) => `${pass} is already done: its date can’t be in the future.`,
  outOfOrder: (later: string, earlier: string) => `Dates out of order: ${later} would come before ${earlier}.`,
};
