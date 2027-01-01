export default {
  totals: (count: string, focus: string, pauses: string, efficiency: string) =>
    `${count} · Focus time: ${focus} · Pauses: ${pauses} · Efficiency: ${efficiency}`,
  count: (n: number) => (n === 1 ? '1 activity' : `${n} activities`),
};
