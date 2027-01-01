/** The running study session. Kept in `localStorage`, so that a reload doesn't lose it. */
import { useEffect, useState } from 'preact/hooks';
import { normalize } from '../domain/catalog';
import { todayInSaoPaulo } from '../domain/date';
import type { QuestionType } from '../db/types';
import { dismissCountdownNotice, notifyCountdownEnd } from './notify';
import { breakMinutes } from '../domain/today';
import { STORAGE_ID } from '../i18n/storage';

export interface Session {
  subjectId: number;
  topicId: number | null;
  /** When Start was pressed, in epoch milliseconds. */
  startedAt: number;
  /** Milliseconds studied before the current run. */
  elapsed: number;
  /** When the current run began; null while paused. */
  since: number | null;
  /** When the current pause began; null while running. */
  pausedAt: number | null;
  /** Milliseconds paused and then resumed from. Null, as `pauses`, for a session begun before pauses were kept. */
  pausedMs: number | null;
  pauses: number | null;
  /** Net study time the countdown ends at; null for a stopwatch, and once the countdown has ended. */
  target: number | null;
  /** The countdown ended and its alarm was not silenced yet. */
  ringing: boolean;
  /** The countdown ended: the block takes no more time, and can only be saved or discarded. */
  done: boolean;
  /** The last time the app was seen running this session. */
  seen: number;
  /** Time the app was closed or suspended during a run, waiting for the student to keep or drop it. */
  away: number;
  /** When the first unanswered gap began; null with none. */
  awayFrom: number | null;
}

/** Longer than any throttling of a background tab: past it, the app was not running. */
export const AWAY_MS = 5 * 60_000;
const SEEN_EVERY_MS = 5000;
/** A break longer than this, in a session begun on an earlier day, ends it: a short one may cross midnight. */
export const STALE_MS = 3 * 3600_000;

/** Whether a session that stopped at `stopped` belongs to a day gone by, and can take no more time. */
const isOver = (startedAt: number, stopped: number, now: number) =>
  now - stopped > STALE_MS && todayInSaoPaulo(new Date(startedAt)) !== todayInSaoPaulo(new Date(now));

/** A paused session that can only be saved, on the day it began, or discarded. */
export const isStale = ({ since, startedAt, pausedAt, seen }: Session, now = Date.now()) => since === null && isOver(startedAt, pausedAt ?? seen, now);

const KEY = `${STORAGE_ID}.timer`;

function load(): Session | null {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Session | null;
    const valid =
      stored && [stored.subjectId, stored.startedAt, stored.elapsed].every(Number.isFinite) && (stored.since === null || Number.isFinite(stored.since));
    if (!valid) return null;
    const known = [stored.pausedMs, stored.pauses].every(Number.isFinite) && (stored.pausedAt === null || Number.isFinite(stored.pausedAt));
    const whole: Session = {
      ...stored,
      target: Number.isFinite(stored.target) ? stored.target : null,
      ringing: stored.ringing === true,
      done: stored.done === true || stored.ringing === true,
      seen: Number.isFinite(stored.seen) ? stored.seen : (stored.since ?? Date.now()),
      away: Number.isFinite(stored.away) ? stored.away : 0,
      awayFrom: Number.isFinite(stored.awayFrom) ? stored.awayFrom : null,
    };
    return known ? whole : { ...whole, pausedAt: null, pausedMs: null, pauses: null };
  } catch {
    return null;
  }
}

let session = load();
const listeners = new Set<() => void>();

function set(next: Session | null) {
  session = next;
  try {
    if (next) localStorage.setItem(KEY, JSON.stringify(next));
    else localStorage.removeItem(KEY);
  } catch {
    // Without storage the session still runs, only not past a reload.
  }
  listeners.forEach((listener) => listener());
}

const BREAK_KEY = `${STORAGE_ID}.break`;

function loadBreak() {
  try {
    const until = Number(localStorage.getItem(BREAK_KEY));
    return Number.isFinite(until) && until > Date.now() ? until : null;
  } catch {
    return null;
  }
}

/** When the break after a block ends. Kept apart from the session, which is saved while it still runs. */
let breakUntil = loadBreak();
const breakListeners = new Set<() => void>();

function setBreak(until: number | null) {
  breakUntil = until;
  try {
    if (until === null) localStorage.removeItem(BREAK_KEY);
    else localStorage.setItem(BREAK_KEY, String(until));
  } catch {
    // Without storage the break lasts until a reload.
  }
  breakListeners.forEach((listener) => listener());
}

/** What is left of the break, or null without one. */
export const breakSeconds = (now = Date.now()) => (breakUntil === null || breakUntil <= now ? null : Math.ceil((breakUntil - now) / 1000));

/** Ends the break now. The block's alarm, if still ringing, stops with it. */
export function skipBreak() {
  setBreak(null);
  silenceAlarm();
}

const elapsedMs = ({ elapsed, since }: Session, now: number) => elapsed + (since === null ? 0 : Math.max(0, now - since));

/** Time still waiting for an answer is left out. */
export const elapsedSeconds = (current: Session, now = Date.now()) => Math.floor(Math.max(0, elapsedMs(current, now) - current.away) / 1000);

/** What is left of the countdown, or null without one. */
export const remainingSeconds = (current: Session, now = Date.now()) =>
  current.target === null ? null : Math.ceil(Math.max(0, current.target - Math.max(0, elapsedMs(current, now) - current.away)) / 1000);

/**
 * Called often while a session runs. Notices that the app was not running, and ends a countdown that
 * reached zero: the session pauses at exactly its length. `keep` also stores the time of this call.
 */
export function beat(keep = false) {
  if (!session || session.since === null) return;
  const now = Date.now();
  const from = Math.max(session.seen, session.since);
  const gap = now - from;
  if (gap > AWAY_MS) return set({ ...session, away: session.away + gap, awayFrom: session.awayFrom ?? from, seen: now });
  const { target, away } = session;
  const over = target === null || away > 0 ? -1 : elapsedMs(session, now) - target;
  if (over >= 0) {
    // Counted from when the block ended: a break slept through is not given again.
    setBreak(now - over + breakMinutes(target! / 60_000) * 60_000);
    set({ ...session, elapsed: target!, since: null, pausedAt: now - over, target: null, ringing: true, done: true, seen: now });
    notifyCountdownEnd();
  } else if (keep || now - session.seen >= SEEN_EVERY_MS) set({ ...session, seen: now });
}

/** Whether the time away still fits in the countdown: then it was most likely spent studying away from the screen. */
export const awayFitsCountdown = ({ target, since, awayFrom, elapsed, away }: Session) =>
  target !== null && since !== null && awayFrom !== null && elapsed + Math.max(0, awayFrom - since) + away <= target;

/**
 * Answers for the time the app was not running: it counts as study, or it is left out. Returns what takes the
 * answer back and asks again, which is false once the session has moved on.
 */
export function settleAway(count: boolean): (() => boolean) | null {
  if (!session?.away) return null;
  const previous = session;
  const previousBreak = breakUntil;
  const now = Date.now();
  const { startedAt, since, elapsed, away, awayFrom } = previous;
  const answered = { away: 0, awayFrom: null, seen: now };
  // Dropping a gap that began on an earlier day ends the session there: what comes next is another one.
  if (!count && since !== null && awayFrom !== null && isOver(startedAt, awayFrom, now)) {
    set({ ...previous, ...answered, elapsed: elapsed + Math.max(0, awayFrom - since), since: null, pausedAt: awayFrom, target: null });
  } else {
    set({ ...previous, ...answered, elapsed: count ? elapsed : elapsed - away });
    beat();
  }
  const after = session!;
  return () => {
    const moved = (['startedAt', 'since', 'elapsed', 'pausedAt', 'awayFrom'] as const).some((key) => session?.[key] !== after[key]);
    if (moved) return false;
    silenceAlarm();
    // A countdown that the answer ended had started a break.
    setBreak(previousBreak);
    set({ ...previous, seen: Date.now() });
    return true;
  };
}

export function silenceAlarm() {
  if (!session?.ringing) return;
  set({ ...session, ringing: false });
  dismissCountdownNotice();
}

/** With `minutes`, the session counts down and rings at the end. */
export function startSession(subjectId: number, topicId: number | null, minutes: number | null = null) {
  if (session) return;
  const now = Date.now();
  const target = minutes === null ? null : minutes * 60_000;
  setBreak(null);
  set({ subjectId, topicId, startedAt: now, elapsed: 0, since: now, pausedAt: null, pausedMs: 0, pauses: 0, target, ringing: false, done: false, seen: now, away: 0, awayFrom: null });
}

export function pauseSession() {
  beat();
  if (session?.since == null || session.away > 0) return;
  const now = Date.now();
  set({ ...session, elapsed: session.elapsed + Math.max(0, now - session.since), since: null, pausedAt: now });
}

export function resumeSession() {
  if (!session || session.since !== null || session.done || isStale(session)) return;
  const now = Date.now();
  const { pausedAt, pausedMs, pauses } = session;
  const counted =
    pausedAt === null || pausedMs === null || pauses === null ? {} : { pausedMs: pausedMs + Math.max(0, now - pausedAt), pauses: pauses + 1 };
  set({ ...session, ...counted, since: now, pausedAt: null, ringing: false, seen: now });
}

/** The pauses the student came back from: the one that ends a session isn't one. Null when unknown. */
export const sessionPause = ({ pausedMs, pauses }: Session) =>
  pausedMs === null || pauses === null ? null : { seconds: Math.round(pausedMs / 1000), count: pauses };

export function discardSession() {
  if (session?.ringing) dismissCountdownNotice();
  setDraft(null);
  set(null);
}

/** What was typed about a session not yet saved, as it was typed. */
export interface Draft {
  /** The subject and topic picked in place of the session's; null while untouched. */
  choice: [number | null, number | null] | null;
  notes: string;
  total: string;
  correct: string;
  type: QuestionType | '';
  pages: string;
  /** The box that moves the resume cursor; null while untouched. */
  resume: boolean | null;
}

const EMPTY_DRAFT: Draft = { choice: null, notes: '', total: '', correct: '', type: '', pages: '', resume: null };
const DRAFT_KEY = `${STORAGE_ID}.timer-draft`;
type StoredDraft = Draft & { startedAt: number };

function loadStoredDraft(): StoredDraft | null {
  try {
    const stored = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null') as StoredDraft | null;
    const valid = stored && [stored.notes, stored.total, stored.correct, stored.type, stored.pages].every((text) => typeof text === 'string');
    return valid ? { ...stored, choice: Array.isArray(stored.choice) ? stored.choice : null } : null;
  } catch {
    return null;
  }
}

/** Kept apart from the session, so that taking back an answer about the session leaves the text alone. */
let draft = loadStoredDraft();

function setDraft(next: StoredDraft | null) {
  draft = next;
  try {
    if (next) localStorage.setItem(DRAFT_KEY, JSON.stringify(next));
    else localStorage.removeItem(DRAFT_KEY);
  } catch {
    // Without storage the draft lasts until a reload.
  }
}

/** What was typed about this session, or an empty form. */
export function sessionDraft({ startedAt }: Session): Draft {
  if (draft?.startedAt !== startedAt) return EMPTY_DRAFT;
  const { startedAt: _, ...typed } = draft;
  return typed;
}

export const keepDraft = ({ startedAt }: Session, typed: Draft) => setDraft({ ...typed, startedAt });

interface Named {
  subjects: { id: number; name: string }[];
  topics: { id: number; topic: string }[];
}

/**
 * A backup brings its own ids, so the running session stays only if its subject is still the one under
 * that id; a content that isn't is left out. Returns what brings the session back, if it was changed.
 */
export function keepSessionAcross(before: Named, after: Named): (() => void) | null {
  const previous = session;
  if (!previous) return null;
  const same = <T extends { id: number }>(a: T[], b: T[], id: number, text: (row: T) => string) => {
    const [x, y] = [a, b].map((list) => list.find((row) => row.id === id));
    return !!x && !!y && normalize(text(x)) === normalize(text(y));
  };
  const sameSubject = (id: number) => same(before.subjects, after.subjects, id, (s) => s.name);
  const sameTopic = (id: number | null) => id === null || same(before.topics, after.topics, id, (t) => t.topic);

  // A subject or topic picked in the form goes back to the session's own if its id now names something else.
  const typed = draft;
  const [subjectId, topicId] = (typed?.startedAt === previous.startedAt && typed.choice) || [null, null];
  const moved = subjectId !== null && !(sameSubject(subjectId) && sameTopic(topicId));
  if (moved) setDraft({ ...typed!, choice: null });

  if (!sameSubject(previous.subjectId)) set(null);
  else if (!sameTopic(previous.topicId)) set({ ...previous, topicId: null });
  else if (!moved) return null;
  return () => {
    // Only the pick comes back: what was typed since then stays.
    if (moved && draft?.startedAt === previous.startedAt) setDraft({ ...draft, choice: typed!.choice });
    set(previous);
  };
}

const VIEW_KEY = `${STORAGE_ID}.timer-view`;

function loadShowElapsed() {
  try {
    return localStorage.getItem(VIEW_KEY) === 'elapsed';
  } catch {
    return false;
  }
}

let showElapsed = loadShowElapsed();
const viewListeners = new Set<() => void>();

export function chooseShowElapsed(next: boolean) {
  showElapsed = next;
  try {
    localStorage.setItem(VIEW_KEY, next ? 'elapsed' : 'remaining');
  } catch {
    // Without storage the choice lasts until a reload.
  }
  viewListeners.forEach((listener) => listener());
}

/** Whether a countdown shows the time studied instead of the time left. Kept for the sessions to come. */
export function useShowElapsed() {
  const [current, setCurrent] = useState(showElapsed);
  useEffect(() => {
    const listener = () => setCurrent(showElapsed);
    viewListeners.add(listener);
    listener();
    return () => void viewListeners.delete(listener);
  }, []);
  return current;
}

export function useSession() {
  const [current, setCurrent] = useState(session);
  useEffect(() => {
    const listener = () => setCurrent(session);
    listeners.add(listener);
    listener();
    return () => void listeners.delete(listener);
  }, []);
  return current;
}

/** What is left of the break, counted down while the app is open. */
export function useBreak() {
  const [left, setLeft] = useState(breakSeconds);
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    const check = () => {
      const next = breakSeconds();
      setLeft(next);
      if (next === null) clearInterval(timer);
    };
    const listener = () => {
      clearInterval(timer);
      timer = setInterval(check, 250);
      check();
    };
    breakListeners.add(listener);
    listener();
    return () => {
      breakListeners.delete(listener);
      clearInterval(timer);
    };
  }, []);
  return left;
}

/** Whether the session is stale, checked again while the app stays open. */
export function useStale(current: Session | null) {
  const [, check] = useState(0);
  const paused = current !== null && current.since === null;
  useEffect(() => {
    if (!paused) return;
    const again = () => check((n) => n + 1);
    const timer = setInterval(again, 30_000);
    document.addEventListener('visibilitychange', again);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', again);
    };
  }, [paused]);
  return current !== null && isStale(current);
}
