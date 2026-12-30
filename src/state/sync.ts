import { applyPatch } from '../db/patch';
import type { AppState, StatePatch } from '../db/types';

export interface SyncHost {
  setState: (update: (s: AppState | null) => AppState | null) => void;
  setPending: (count: number) => void;
  setError: (message: string | null) => void;
  /** The whole stored state, asked for after a write fails. */
  reload: () => Promise<AppState>;
}

/**
 * An error stays until the student writes again with nothing pending, so a later success can't hide it.
 * Applies `optimistic` at once, then adopts what was stored after the last queued write.
 * Relies on answers arriving in the order the requests were sent, which the worker's queue ensures.
 */
export function createSync({ setState, setPending, setError, reload }: SyncHost) {
  let inFlight = 0;
  /** Answers not yet shown, in the order the writes ran. */
  const unapplied: StatePatch[] = [];

  return async function run(optimistic: ((s: AppState) => AppState) | null, send: () => Promise<StatePatch>) {
    if (inFlight === 0) setError(null);
    setPending(++inFlight);
    if (optimistic) setState((s) => s && optimistic(s));
    try {
      unapplied.push(await send());
      if (inFlight === 1) {
        const patches = unapplied.splice(0);
        setState((s) => s && patches.reduce(applyPatch, s));
      }
    } catch (e) {
      setError((e as Error).message);
      reload().then(
        (stored) => setState(() => stored),
        () => {},
      );
    } finally {
      setPending(--inFlight);
    }
  };
}
