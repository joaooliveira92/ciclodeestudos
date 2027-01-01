import { STORAGE_ID } from '../src/i18n/storage';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { efficiency, formatPauses, pauseSummary } from '../src/domain/activity';
import type { Activity } from '../src/db/types';

const load = async () => {
  vi.resetModules();
  return import('../src/state/timer');
};
const stored = () => JSON.parse(localStorage.getItem(`${STORAGE_ID}.timer`)!);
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
    open(timer, 10);
    timer.pauseSession();
    minutes(5);
    timer.resumeSession();
    open(timer, 2);
    timer.pauseSession();
    minutes(30);
    expect(timer.sessionPause(stored())).toEqual({ seconds: 300, count: 1 });
    expect(timer.elapsedSeconds(stored())).toBe(720);
  });

  it('are unknown for a session begun before they were kept', async () => {
    localStorage.setItem(`${STORAGE_ID}.timer`, JSON.stringify({ subjectId: 1, topicId: null, startedAt: 0, elapsed: 60_000, since: null }));
    const timer = await load();
    timer.resumeSession();
    minutes(1);
    timer.pauseSession();
    timer.resumeSession();
    expect(timer.sessionPause(stored())).toBeNull();
  });
});

describe('the draft about a session', () => {
  it('outlives a reload, belongs to that session only and goes with it', async () => {
    const timer = await load();
    timer.startSession(1, null);
    timer.keepDraft(stored(), { ...timer.sessionDraft(stored()), notes: 'Review NAT', total: '5' });
    const reopened = await load();
    expect(reopened.sessionDraft(stored())).toMatchObject({ notes: 'Review NAT', total: '5', choice: null });
    expect(reopened.sessionDraft({ ...stored(), startedAt: 1 }).notes).toBe('');
    reopened.discardSession();
    expect(localStorage.getItem(`${STORAGE_ID}.timer-draft`)).toBeNull();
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

/** The app open for `n` minutes: it looks at the session as it goes. */
const open = (timer: Awaited<ReturnType<typeof load>>, n: number) => {
  for (let i = 0; i < n * 60; i++) {
    vi.advanceTimersByTime(1000);
    timer.beat();
  }
};

describe('a countdown', () => {
  it('pauses at exactly its length and rings', async () => {
    const timer = await load();
    timer.startSession(1, null, 10);
    open(timer, 4);
    expect(timer.remainingSeconds(stored())).toBe(360);
    open(timer, 7);
    expect(stored()).toMatchObject({ since: null, target: null, ringing: true });
    expect(timer.elapsedSeconds(stored())).toBe(600);
    timer.resumeSession();
    open(timer, 1);
    expect(stored()).toMatchObject({ since: null, done: true });
    expect(timer.elapsedSeconds(stored())).toBe(600);
  });

  it('starts a break that outlives the session, until it ends or is skipped', async () => {
    const timer = await load();
    timer.startSession(1, null, 10);
    open(timer, 10);
    expect(timer.breakSeconds()).toBe(300);
    minutes(2);
    timer.discardSession();
    expect((await load()).breakSeconds()).toBe(180);
    minutes(3);
    expect(timer.breakSeconds()).toBeNull();

    timer.startSession(1, null, 50);
    open(timer, 50);
    expect(timer.breakSeconds()).toBe(600);
    timer.skipBreak();
    expect(timer.breakSeconds()).toBeNull();
    expect(stored()).toMatchObject({ ringing: false, done: true });
  });

  it('ends a break when another session starts', async () => {
    const timer = await load();
    timer.startSession(1, null, 10);
    open(timer, 10);
    timer.discardSession();
    timer.startSession(1, null);
    expect(timer.breakSeconds()).toBeNull();
  });

  it('does not run on while paused', async () => {
    const timer = await load();
    timer.startSession(1, null, 10);
    open(timer, 4);
    timer.pauseSession();
    minutes(60);
    timer.beat();
    expect(timer.remainingSeconds(stored())).toBe(360);
  });
});

describe('time with the app not running', () => {
  it('is left out until answered, then dropped or counted', async () => {
    for (const [count, seconds] of [[false, 720], [true, 4320]] as const) {
      localStorage.removeItem(`${STORAGE_ID}.timer`);
      const timer = await load();
      timer.startSession(1, null);
      open(timer, 10);
      minutes(60);
      const reopened = await load();
      reopened.beat();
      expect(reopened.elapsedSeconds(stored())).toBe(600);
      reopened.settleAway(count);
      open(reopened, 2);
      expect(reopened.elapsedSeconds(stored())).toBe(seconds);
    }
  });

  it('ends a countdown only if it is counted', async () => {
    const timer = await load();
    timer.startSession(1, null, 30);
    open(timer, 10);
    minutes(60);
    timer.beat();
    expect(stored().ringing).toBe(false);
    timer.settleAway(true);
    expect(stored()).toMatchObject({ ringing: true, since: null });
    expect(timer.elapsedSeconds(stored())).toBe(1800);
  });
});

describe('the answer for time away', () => {
  const gone = async (minutesAway: number, count: boolean) => {
    const timer = await load();
    timer.startSession(1, null, 30);
    open(timer, 10);
    minutes(minutesAway);
    timer.beat();
    const fits = timer.awayFitsCountdown(stored());
    return { timer, fits, undo: timer.settleAway(count)! };
  };

  it('is counted by default only while it fits in the countdown', async () => {
    expect((await gone(15, true)).fits).toBe(true);
    localStorage.removeItem(`${STORAGE_ID}.timer`);
    expect((await gone(60, true)).fits).toBe(false);
  });

  it('can be taken back, whichever it was', async () => {
    for (const [away, count] of [[15, true], [15, false], [60, true], [60, false]] as const) {
      localStorage.removeItem(`${STORAGE_ID}.timer`);
      const { timer, undo } = await gone(away, count);
      expect(undo()).toBe(true);
      expect(stored()).toMatchObject({ away: away * 60_000, ringing: false, done: false });
      expect(timer.breakSeconds()).toBeNull();
      expect(timer.elapsedSeconds(stored())).toBe(600);
    }
  });

  it('stays once the session has moved on', async () => {
    const { timer, undo } = await gone(15, false);
    open(timer, 1);
    timer.pauseSession();
    expect(undo()).toBe(false);
    expect(timer.elapsedSeconds(stored())).toBe(660);
  });
});
