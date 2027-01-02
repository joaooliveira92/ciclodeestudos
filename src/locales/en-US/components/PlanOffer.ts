export default {
  ready: (names: string, count: number) => `You are on pace: ${names} can join the cycle${count > 1 ? ' together' : ''}.`,
  activate: (name: string) => `Add ${name} to the cycle`,
  activateBatch: (count: number) => `Add ${count} subjects to the cycle`,
  next: (name: string) => `Next in the queue: ${name}.`,
  core: (day: number) => `The first days are for settling into your subjects: new ones are offered from day ${day}.`,
  exam: 'The post-notice phase takes up no new subjects.',
  schedule: (day: number) => `The next batch is due on day ${day}.`,
  scheduleDone: 'The scheduled batches are done: add any more by hand.',
  pace: (needed: number, days: number, percent: number) =>
    `It is offered once you study ${needed}% of the time planned over ${days} days; you are at ${percent}%.`,
  unstudied: (names: string, more: number, days: number) =>
    `Study every active subject first. Not studied in the last ${days} days: ${names}${more ? ` and ${more} more` : ''}.`,
};
