export default {
  ready: (name: string) => `You are on pace: ${name} can join the cycle.`,
  activate: (name: string) => `Add ${name} to the cycle`,
  next: (name: string) => `Next in the queue: ${name}.`,
  early: (day: number) => `The first days are for settling into your subjects: new ones are offered from day ${day}.`,
  exam: 'The post-notice phase takes up no new subjects.',
  spacing: (day: number) => `It is offered from day ${day}, to give the last one added time to settle.`,
  pace: (needed: number, days: number, percent: number) =>
    `It is offered once you study ${needed}% of the time planned over ${days} days; you are at ${percent}%.`,
  unstudied: (names: string, more: number, days: number) =>
    `Study every active subject first. Not studied in the last ${days} days: ${names}${more ? ` and ${more} more` : ''}.`,
};
