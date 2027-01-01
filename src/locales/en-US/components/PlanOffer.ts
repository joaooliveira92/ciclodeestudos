export default {
  ready: (name: string) => `You are on pace: ${name} can join the cycle.`,
  activate: (name: string) => `Add ${name} to the cycle`,
  next: (name: string) => `Next in the queue: ${name}.`,
  limit: (cap: number) => `The plan holds up to ${cap} active subjects for now.`,
  exam: (days: number) => `With ${days} days or less to the exam, the plan offers no new subjects.`,
  reading: 'It is offered when you finish the lessons of another subject.',
  untracked: 'It is offered when you finish the lessons of a subject: set how many each one has below.',
  spacing: (days: number) => `It can be offered in ${days} ${days === 1 ? 'day' : 'days'}.`,
  pace: (needed: number, days: number, percent: number) =>
    `It is offered once you study ${needed}% of the time planned over ${days} days; you are at ${percent}%.`,
  unstudied: (names: string, more: number, days: number) =>
    `Study every active subject first. Not studied in the last ${days} days: ${names}${more ? ` and ${more} more` : ''}.`,
};
