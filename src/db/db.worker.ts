import sqlite3InitModule, { type Database, type Sqlite3Static } from '@sqlite.org/sqlite-wasm';
import { adoptLocale } from '../i18n/locale';
import * as repo from './repository';
import type { BlockReason, InitResult, Requests, StatePatch, WorkerRequest, WorkerResponse } from './types';
import { STORAGE_ID } from '../i18n/storage';

const POOL_DIRECTORY = `/${STORAGE_ID}-pool`;
const DB_PATH = `/${STORAGE_ID}.sqlite3`;
/** A reloading page can find the previous worker still releasing its handles. */
const LOCK_RETRIES = 4;
const LOCK_RETRY_MS = 150;

const POOL_OPTIONS = {
  directory: POOL_DIRECTORY,
  // By default a failed start deletes the pool, which would destroy saved data
  // whenever another tab (or a page still unloading) holds the lock.
  preserveOnInitFailure: true,
  // Missing from the package's type definitions; needed for the retry to run.
  forceReinitIfPreviouslyFailed: true,
};

let db: Database;

// Fetched and compiled at once, not when first asked for. `init` reports a failure.
const loading = sqlite3InitModule();
loading.catch(() => {});

function classify(error: unknown): BlockReason {
  const { name, message } = error as Error;
  // A file another tab holds is `NoModificationAllowedError`, but `InvalidStateError` in WebKit.
  return name === 'NoModificationAllowedError' || name === 'InvalidStateError' || /access ?handle/i.test(message ?? '') && !/missing/i.test(message)
    ? 'locked_other_tab'
    : 'unsupported';
}

async function openPersistent(sqlite3: Sqlite3Static): Promise<Database> {
  for (let attempt = 1; ; attempt++) {
    try {
      const poolUtil = await sqlite3.installOpfsSAHPoolVfs(POOL_OPTIONS);
      return new poolUtil.OpfsSAHPoolDb(DB_PATH);
    } catch (error) {
      if (classify(error) !== 'locked_other_tab' || attempt >= LOCK_RETRIES) throw error;
      await new Promise((resolve) => setTimeout(resolve, LOCK_RETRY_MS));
    }
  }
}

async function init(): Promise<InitResult> {
  if (!db) {
    const sqlite3 = await loading;
    let opened: Database;
    try {
      opened = await openPersistent(sqlite3);
    } catch (error) {
      console.warn('The persistent database could not be opened.', error);
      return { blocked: classify(error) };
    }
    try {
      repo.migrate(opened);
    } catch (error) {
      console.warn('The saved data could not be upgraded.', error);
      return { blocked: 'upgrade_failed' };
    }
    db = opened;
  }
  return { blocked: null, state: repo.getState(db) };
}

async function handle(request: WorkerRequest): Promise<Requests[WorkerRequest['method']]['result']> {
  if (request.method === 'init') {
    adoptLocale(request.args[0]);
    return init();
  }
  if (request.method === 'setLocale') {
    adoptLocale(request.args[0]);
    return null;
  }
  if (request.method === 'getState') return repo.getState(db);
  if (request.method === 'exportData') return repo.exportData(db);
  const write = repo.WRITES[request.method] as (db: Database, ...args: unknown[]) => StatePatch;
  return write(db, ...request.args);
}

// Requests run strictly one at a time, in arrival order.
let queue: Promise<void> = Promise.resolve();

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const request = event.data;
  queue = queue.then(async () => {
    let response: WorkerResponse;
    try {
      response = { id: request.id, ok: true, result: await handle(request) };
    } catch (error) {
      console.error(error);
      response = { id: request.id, ok: false, error: error instanceof Error ? error.message : String(error) };
    }
    self.postMessage(response);
  });
};
