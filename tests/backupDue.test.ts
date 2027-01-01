import { describe, expect, it } from 'vitest';
import { backupDue } from '../src/domain/backup';

describe('backupDue', () => {
  it('asks with no backup, and again once one is a week old', () => {
    expect(backupDue(null, null, '2030-01-10')).toBe(true);
    expect(backupDue('2030-01-04', null, '2030-01-10')).toBe(false);
    expect(backupDue('2030-01-03', null, '2030-01-10')).toBe(true);
  });

  it('stays away for three days once put off', () => {
    expect(backupDue(null, '2030-01-08', '2030-01-10')).toBe(false);
    expect(backupDue(null, '2030-01-07', '2030-01-10')).toBe(true);
  });
});
