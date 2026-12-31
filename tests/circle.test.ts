import { describe, expect, it } from 'vitest';
import { angleOf, CYCLE_MAX, CYCLE_MIN, indexAt, pointAt, slices } from '../src/domain/circle';

describe('study cycle circle', () => {
  it('finds each node from its own direction, at every size', () => {
    for (let count = 1; count <= CYCLE_MAX + 5; count++)
      for (let i = 0; i < count; i++) {
        const [x, y] = pointAt(angleOf(i, count), 300);
        expect(indexAt(x - 500, y - 500, count)).toBe(i);
      }
  });

  it('closes the circle with slices in proportion to the weights', () => {
    for (let count = CYCLE_MIN; count <= CYCLE_MAX; count++) {
      const parts = slices(Array.from({ length: count }, (_, i) => (i ? 1 : 2)));
      expect(parts[0].share).toBeCloseTo(2 / (count + 1));
      expect(parts.at(-1)!.to).toBeCloseTo(360);
    }
  });
});
