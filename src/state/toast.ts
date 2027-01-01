import { subscribeLocale } from '../i18n/locale';

export interface Toast {
  title: string;
  description?: string;
  tone?: 'default' | 'error';
  action?: { label: string; run: () => void };
}

export type ShownToast = Toast & { id: number };

/** Long enough to read and to reach "Undo". An error stays until it is closed. */
const DURATION_MS = 10_000;
const MAX_SHOWN = 3;

let toasts: ShownToast[] = [];
let nextId = 0;
/** Open hosts, the newest last: only that one shows the toasts, as it is the one on top. */
let hosts: symbol[] = [];
const listeners = new Set<() => void>();
const timers = new Map<number, ReturnType<typeof setTimeout>>();
let held = false;

const publish = () => listeners.forEach((listener) => listener());

function stopTimers() {
  timers.forEach(clearTimeout);
  timers.clear();
}

/** Starts the countdown of every toast that has none. After a pause each starts over. */
function startTimers() {
  if (held || document.hidden) return;
  for (const { id, tone } of toasts) {
    if (tone !== 'error' && !timers.has(id)) timers.set(id, setTimeout(() => dismiss(id), DURATION_MS));
  }
}

function keep(next: ShownToast[]) {
  for (const [id, timer] of timers) {
    if (next.some((t) => t.id === id)) continue;
    clearTimeout(timer);
    timers.delete(id);
  }
  toasts = next;
  // With nothing left there is nothing under the pointer to hold.
  if (toasts.length === 0) held = false;
  startTimers();
  publish();
}

export function toast(input: Toast) {
  // A repeated message replaces itself; one with an action never does, as each undoes something else.
  const others = toasts.filter((t) => t.action || t.title !== input.title || t.description !== input.description);
  keep([...others, { ...input, id: ++nextId }].slice(-MAX_SHOWN));
}

export const dismiss = (id: number) => keep(toasts.filter((t) => t.id !== id));

/** Drops the toasts that could still change something. */
export const dismissActions = () => keep(toasts.filter((t) => !t.action));

/** While the pointer or the focus is on a toast, none of them goes away. */
export function hold(next: boolean) {
  held = next;
  if (held) stopTimers();
  else startTimers();
}

// Their texts were built in the language being left.
subscribeLocale(() => keep([]));

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => (document.hidden ? stopTimers() : startTimers()));
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function addHost(host: symbol) {
  hosts = [...hosts, host];
  publish();
  return () => {
    hosts = hosts.filter((h) => h !== host);
    held = false;
    startTimers();
    publish();
  };
}

export const toastsFor = (host: symbol) => (hosts[hosts.length - 1] === host ? toasts : []);
