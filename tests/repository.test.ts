import sqlite3InitModule, { type Database } from '@sqlite.org/sqlite-wasm';
import { beforeEach, describe, expect, it } from 'vitest';
import * as repo from '../src/db/repository';

const sqlite3 = await sqlite3InitModule();
let db: Database;

const addNamed = (name: string) => {
  repo.addSubject(db);
  repo.updateSubject(db, repo.getState(db).subjects.at(-1)!.id, { name });
};
const order = () => repo.getState(db).subjects.map((s) => [s.name, s.sort_order]);

beforeEach(() => {
  db = new sqlite3.oo1.DB();
  repo.migrate(db);
});

describe('repository', () => {
  it('seeds once and keeps edits across repeated migrations', () => {
    expect(repo.getState(db).days.map((d) => d.net_hours)).toEqual([8, 2, 2, 2, 2, 2, 2]);
    repo.updateDay(db, 0, 4.5);
    repo.updateConfig(db, { target_subject_count: 8 });
    repo.migrate(db);
    const state = repo.getState(db);
    expect(state.days[0].net_hours).toBe(4.5);
    expect(state.config).toEqual({
      cycle_divisor: 3,
      target_subject_count: 8,
      ideal_min_minutes: 50,
      ideal_max_minutes: 90,
    });
  });

  it('keeps sort_order contiguous through moves and deletes', () => {
    ['A', 'B', 'C'].forEach(addNamed);
    const [a, b] = repo.getState(db).subjects;
    repo.moveSubject(db, b.id, -1);
    expect(order()).toEqual([['B', 0], ['A', 1], ['C', 2]]);
    repo.moveSubject(db, b.id, -1); // already first
    repo.deleteSubject(db, a.id);
    expect(order()).toEqual([['B', 0], ['C', 1]]);
  });

  it('restores the defaults', () => {
    addNamed('A');
    repo.updateDay(db, 3, 9);
    repo.updateConfig(db, { target_subject_count: 3 });
    repo.resetDefaults(db);
    const state = repo.getState(db);
    expect(state.subjects).toEqual([]);
    expect(state.days[3].net_hours).toBe(2);
    expect(state.config.target_subject_count).toBeNull();
  });
});
