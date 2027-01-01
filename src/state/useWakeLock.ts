import { useEffect } from 'preact/hooks';

/** Keeps the screen from turning off while `active`, where the browser supports it. */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let asking = false;
    let done = false;
    // The browser drops the lock when the page is hidden, so it is asked for again on the way back.
    const acquire = async () => {
      if (asking || document.hidden || (lock && !lock.released)) return;
      asking = true;
      try {
        lock = await navigator.wakeLock.request('screen');
        if (done) await lock.release();
      } catch {
        // Refused, as on a low battery: the screen turns off as it would anyway.
      }
      asking = false;
    };
    const ask = () => void acquire();
    ask();
    document.addEventListener('visibilitychange', ask);
    return () => {
      done = true;
      document.removeEventListener('visibilitychange', ask);
      void lock?.release().catch(() => {});
    };
  }, [active]);
}
