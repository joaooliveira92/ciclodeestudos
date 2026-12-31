/** The running study session. Kept in `localStorage`, so that a reload doesn't lose it. */
import { useEffect, useState } from 'preact/hooks';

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
}

const KEY = 'ciclo-pre.timer';

function load(): Session | null {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Session | null;
    const valid =
      stored && [stored.subjectId, stored.startedAt, stored.elapsed].every(Number.isFinite) && (stored.since === null || Number.isFinite(stored.since));
    if (!valid) return null;
    const known = [stored.pausedMs, stored.pauses].every(Number.isFinite) && (stored.pausedAt === null || Number.isFinite(stored.pausedAt));
    return known ? stored : { ...stored, pausedAt: null, pausedMs: null, pauses: null };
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

export const elapsedSeconds = ({ elapsed, since }: Session, now = Date.now()) =>
  Math.floor((elapsed + (since === null ? 0 : Math.max(0, now - since))) / 1000);

export function startSession(subjectId: number, topicId: number | null) {
  if (session) return;
  const now = Date.now();
  set({ subjectId, topicId, startedAt: now, elapsed: 0, since: now, pausedAt: null, pausedMs: 0, pauses: 0 });
}

export function pauseSession() {
  if (session?.since == null) return;
  const now = Date.now();
  set({ ...session, elapsed: session.elapsed + Math.max(0, now - session.since), since: null, pausedAt: now });
}

export function resumeSession() {
  if (!session || session.since !== null) return;
  const now = Date.now();
  const { pausedAt, pausedMs, pauses } = session;
  const counted =
    pausedAt === null || pausedMs === null || pauses === null ? {} : { pausedMs: pausedMs + Math.max(0, now - pausedAt), pauses: pauses + 1 };
  set({ ...session, ...counted, since: now, pausedAt: null });
}

/** The pauses the student came back from: the one that ends a session isn't one. Null when unknown. */
export const sessionPause = ({ pausedMs, pauses }: Session) =>
  pausedMs === null || pauses === null ? null : { seconds: Math.round(pausedMs / 1000), count: pauses };

export const discardSession = () => set(null);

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
