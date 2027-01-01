export default {
  title: 'Cycle length',
  weekly: 'Study hours per week',
  hour: ['hour', 'hours'] as [string, string],
  total: 'Total cycle length',
  divisor: (value: string) => `weekly hours ÷ ${value}`,
  totalMinutes: 'Total length in min',
  minute: ['minute', 'minutes'] as [string, string],
  count: 'Number of subjects in the cycle',
  following: 'Following the registered subjects',
  average: 'Average time per subject',
  register: 'Add your subjects or enter how many',
  ideal: (min: number, max: number) => `Ideal range: ${min}–${max} min/cycle`,
};
