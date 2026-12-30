import { describe, expect, it } from 'vitest';
import type { Day } from '../src/db/types';
import { addMonths, blockScale, monthGrid, periodTitle, shift, totalHours, weekDates, weekdayIndex } from '../src/domain/calendar';

const days: Day[] = [8, 2, 2, 2, 2, 2, 2].map((net_hours, i) => ({ day_index: i, day_label: `d${i}`, net_hours }));

describe('calendar', () => {
  it('starts the week on Monday', () => {
    expect(weekdayIndex('2026-12-28')).toBe(0);
    expect(weekDates('2027-01-03')).toEqual(weekDates('2026-12-28'));
    expect(weekDates('2026-12-30')[6]).toBe('2027-01-03');
  });

  it('covers a month with whole weeks', () => {
    const grid = monthGrid('2027-02-10');
    expect([grid[0], grid.at(-1), grid.length]).toEqual(['2027-02-01', '2027-02-28', 28]);
    expect(monthGrid('2026-12-30').length).toBe(35);
  });

  it('moves by period without skipping short months', () => {
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(shift('week', '2026-12-30', 1)).toBe('2027-01-06');
    expect(shift('day', '2027-01-01', -1)).toBe('2026-12-31');
  });

  it('totals the recurring hours over real dates', () => {
    expect(totalHours(days, weekDates('2026-12-30'))).toBe(20);
    // March 2027 has five Mondays.
    expect(totalHours(days, monthGrid('2027-03-01').filter((d) => d.startsWith('2027-03')))).toBe(31 * 2 + 5 * 6);
  });

  it('labels periods in pt-BR and bounds the block scale', () => {
    expect(periodTitle('month', '2026-12-30')).toBe('Dezembro de 2026');
    expect(periodTitle('week', '2026-12-30')).toBe('28/12 a 03/01 de 2027');
    expect(blockScale(days)).toBe(8);
    expect(blockScale([{ ...days[0], net_hours: 99 }])).toBe(24);
  });
});
