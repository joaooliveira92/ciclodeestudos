import { sparing } from './lazy';

/** Stores the app so that it opens without a connection. Failing costs only that. */
export function keepForOffline() {
  if (!import.meta.env.PROD || sparing() || !('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}
