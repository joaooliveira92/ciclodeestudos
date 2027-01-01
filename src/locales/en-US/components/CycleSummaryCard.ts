export default {
  title: 'Cycle length',
  total: 'One cycle',
  perWeek: (times: string) => `about ${times} times a week`,
  divisor: (value: string) => `weekly hours ÷ ${value}`,
  stripEmpty: 'Your subjects will line up here',
  blockSum: 'sum of the blocks',
  count: 'Number of subjects in the cycle',
  followingPlan: 'Following the plan’s active subjects',
  following: 'Following the registered subjects',
  average: 'Average time per subject',
  register: 'Add your subjects or enter how many',
  ideal: (min: number, max: number) => `Ideal range: ${min}–${max} min/cycle`,
};
