import type { WorkerAction, Requests, WorkerResponse } from './types';
import { messages } from '../i18n/locale';

const msg = messages(
  { loadFailed: 'O banco de dados não pôde ser carregado.' },
  { loadFailed: 'The database could not be loaded.' },
);

export function createDbClient() {
  const worker = new Worker(new URL('./db.worker.ts', import.meta.url), { type: 'module' });
  const pending = new Map<number, { resolve: (value: any) => void; reject: (error: Error) => void }>();
  let nextId = 0;
  let crashed: Error | null = null;

  worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
    const response = event.data;
    const entry = pending.get(response.id);
    if (!entry) return;
    pending.delete(response.id);
    if (response.ok) entry.resolve(response.result);
    else entry.reject(new Error(response.error));
  };

  worker.onerror = (event) => {
    crashed = new Error(event.message || msg.loadFailed);
    pending.forEach((entry) => entry.reject(crashed!));
    pending.clear();
  };

  return {
    request<M extends WorkerAction>(method: M, ...args: Requests[M]['args']): Promise<Requests[M]['result']> {
      if (crashed) return Promise.reject(crashed);
      return new Promise((resolve, reject) => {
        const id = ++nextId;
        pending.set(id, { resolve, reject });
        worker.postMessage({ id, method, args });
      });
    },
  };
}
