import sqlite3InitModule, { type Database, type Sqlite3Static } from '@sqlite.org/sqlite-wasm';
import * as repo from './repository';
import type { FallbackReason, Requests, WorkerRequest, WorkerResponse } from './types';

const POOL_DIRECTORY = '/ciclo-pre-pool';
const DB_PATH = '/ciclo-pre.sqlite3';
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
let fallback: FallbackReason | null = null;

function classify(error: unknown): FallbackReason {
  const { name, message } = error as Error;
  return name === 'NoModificationAllowedError' || /access ?handle/i.test(message ?? '') && !/missing/i.test(message)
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

async function init() {
  if (!db) {
    const sqlite3 = await sqlite3InitModule();
    try {
      db = await openPersistent(sqlite3);
      repo.migrate(db);
    } catch (error) {
      console.warn('OPFS unavailable, using an in-memory database.', error);
      fallback = classify(error);
      db = new sqlite3.oo1.DB();
      repo.migrate(db);
    }
  }
  return { fallback, state: repo.getState(db) };
}

async function handle(request: WorkerRequest): Promise<Requests[WorkerRequest['method']]['result']> {
  if (request.method === 'init') return init();
  switch (request.method) {
    case 'getState':
      break;
    case 'updateDay':
      repo.updateDay(db, ...request.args);
      break;
    case 'updateConfig':
      repo.updateConfig(db, ...request.args);
      break;
    case 'addSubject':
      repo.addSubject(db, ...request.args);
      break;
    case 'updateSubject':
      repo.updateSubject(db, ...request.args);
      break;
    case 'moveSubject':
      repo.moveSubject(db, ...request.args);
      break;
    case 'deleteSubject':
      repo.deleteSubject(db, ...request.args);
      break;
    case 'resetDefaults':
      repo.resetDefaults(db);
      break;
    case 'setEmphases':
      repo.setEmphases(db, ...request.args);
      break;
    case 'addModule':
      repo.addModule(db, ...request.args);
      break;
    case 'renameModule':
      repo.renameModule(db, ...request.args);
      break;
    case 'deleteModule':
      repo.deleteModule(db, ...request.args);
      break;
    case 'updateProfile':
      repo.updateProfile(db, ...request.args);
      break;
    case 'updateSubjectProgress':
      repo.updateSubjectProgress(db, ...request.args);
      break;
    case 'updateCursor':
      repo.updateCursor(db, ...request.args);
      break;
    case 'advanceCursorBlock':
      repo.advanceCursorBlock(db, ...request.args);
      break;
    case 'addQuestionTopic':
      repo.addQuestionTopic(db, ...request.args);
      break;
    case 'updateQuestionTopic':
      repo.updateQuestionTopic(db, ...request.args);
      break;
    case 'setQuestionRound':
      repo.setQuestionRound(db, ...request.args);
      break;
    case 'importQuestionTopics':
      repo.importQuestionTopics(db, ...request.args);
      break;
    case 'deleteQuestionTopic':
      repo.deleteQuestionTopic(db, ...request.args);
      break;
  }
  return repo.getState(db);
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
      response = { id: request.id, ok: false, error: String(error) };
    }
    self.postMessage(response);
  });
};
