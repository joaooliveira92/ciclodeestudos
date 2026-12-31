import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { efficiency, formatPauses, pauseSummary } from '../src/domain/activity';
import type { Activity } from '../src/db/types';

const load = async () => {
  vi.resetModules();
  return import('../src/state/timer');
};
const stored = () => JSON.parse(localStorage.getItem('ciclo-pre.timer')!);
const minutes = (n: number) => vi.advanceTimersByTime(n * 60_000);

beforeEach(() => {
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
    removeItem: (key: string) => data.delete(key),
  });
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('pauses of a session', () => {
  it('counts the ones resumed from, not the one that ends it', async () => {
    const timer = await load();
    timer.startSession(1, null);
    minutes(10);
    timer.pauseSession();
    minutes(5);
    timer.resumeSession();
    minutes(2);
    timer.pauseSession();
    minutes(30);
    expect(timer.sessionPause(stored())).toEqual({ seconds: 300, count: 1 });
    expect(timer.elapsedSeconds(stored())).toBe(720);
  });

  it('are unknown for a session begun before they were kept', async () => {
    localStorage.setItem('ciclo-pre.timer', JSON.stringify({ subjectId: 1, topicId: null, startedAt: 0, elapsed: 60_000, since: null }));
    const timer = await load();
    timer.resumeSession();
    minutes(1);
    timer.pauseSession();
    timer.resumeSession();
    expect(timer.sessionPause(stored())).toBeNull();
  });
});

describe('efficiency', () => {
  it('is focus over focus and pause, and nothing without either', () => {
    expect(efficiency(750, 150)).toBeCloseTo(5 / 6);
    expect(efficiency(60, 0)).toBe(1);
    expect(efficiency(0, 60)).toBe(0);
    expect(efficiency(0, 0)).toBeNull();
    expect(efficiency(60, null)).toBeNull();
    expect([formatPauses(null, null), formatPauses(0, 0), formatPauses(2, 300)]).toEqual(['—', '0', '2 (00:05:00)']);
  });

  it('of a day leaves out what has no pause data', () => {
    const activity = (duration_seconds: number, pause_seconds: number | null) =>
      ({ duration_seconds, pause_seconds, pause_count: pause_seconds === null ? null : 1 }) as Activity;
    expect(pauseSummary([activity(900, 300), activity(3600, null)])).toEqual({ count: 1, seconds: 300, efficiency: 0.75 });
    expect(pauseSummary([activity(3600, null)])).toEqual({ count: null, seconds: null, efficiency: null });
  });
});
