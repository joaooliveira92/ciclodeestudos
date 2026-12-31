import { describe, expect, it } from 'vitest';
import { chartSlots, colorSlots } from '../src/domain/subjectColor';

const ids = (list: number[]) => list.map((id) => ({ id }));

describe('subject colours', () => {
  it('follow the order of registration, not of the cycle', () => {
    expect(colorSlots(ids([5, 2, 9]))).toEqual(colorSlots(ids([9, 5, 2])));
    expect([...colorSlots(ids([5, 2, 9]))]).toEqual([[2, 1], [5, 2], [9, 3]]);
  });

  it('take the chosen one, leaving the others where they were', () => {
    expect([...colorSlots([{ id: 1, color: 5 }, { id: 2, color: null }])]).toEqual([[1, 5], [2, 2]]);
  });

  it('give a chosen colour priority within a chart', () => {
    const slots = colorSlots([{ id: 1 }, { id: 2, color: 1 }]);
    const chart = chartSlots([1, 2], slots, new Set([2]));
    expect([chart.get(1), chart.get(2)]).toEqual([2, 1]);
  });

  it('never repeat within a chart', () => {
    const slots = colorSlots(ids([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]));
    const chart = chartSlots([1, 3, 4, 5, 6, 7, 9, 10], slots);
    expect(new Set(chart.values()).size).toBe(8);
    expect([chart.get(1), chart.get(10), chart.get(9)]).toEqual([1, 2, 8]);
  });
});
