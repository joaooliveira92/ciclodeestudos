import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import { describe, expect, it } from 'vitest';
import * as repo from '../src/db/repository';
import { suggestEmphases, totalPoints } from '../src/domain/relevance';

const sqlite3 = await sqlite3InitModule();
const fresh = () => {
  const db = new sqlite3.oo1.DB();
  repo.migrate(db);
  return db;
};

/** "BACEN, profile 2": two modules of four subjects each. */
function perfil2() {
  const db = fresh();
  repo.addModule(db, 'Module I');
  repo.addModule(db, 'Module II');
  const [one, two] = repo.getState(db).modules;
  [10, 8, 6, 6, 20, 10, 10, 20].forEach((points, i) => {
    repo.addSubject(db, `D${i}`, i < 4 ? one.id : two.id);
    repo.updateSubject(db, repo.getState(db).subjects[i].id, { points });
  });
  return db;
}

describe('modules', () => {
  it('upgrades a subjects table created before modules existed', () => {
    const db = new sqlite3.oo1.DB();
    db.exec(`CREATE TABLE subjects (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL DEFAULT '',
      emphasis REAL NOT NULL DEFAULT 1.0, sort_order INTEGER NOT NULL DEFAULT 0);
      INSERT INTO subjects (name, emphasis) VALUES ('Antiga', 1.5);`);
    repo.migrate(db);
    repo.migrate(db);
    expect(repo.getState(db).subjects[0]).toMatchObject({ name: 'Antiga', emphasis: 1.5, module_id: null, points: null, weight: null, accuracy_target: null });
  });

  it('keeps the subjects of a deleted module', () => {
    const db = perfil2();
    repo.deleteModule(db, repo.getState(db).modules[0].id);
    const { subjects } = repo.getState(db);
    expect(subjects).toHaveLength(8);
    expect(subjects.filter((s) => s.module_id === null)).toHaveLength(4);
  });

  it('is cleared by reset', () => {
    const db = perfil2();
    repo.resetDefaults(db);
    expect(repo.getState(db).modules).toEqual([]);
  });
});

describe('suggestEmphases', () => {
  const emphases = (db: ReturnType<typeof fresh>) => suggestEmphases(repo.getState(db).subjects).map((c) => c.emphasis);

  it('follows the points of a real exam notice', () => {
    const db = perfil2();
    expect(totalPoints(repo.getState(db).subjects)).toBe(90);
    expect(emphases(db)).toEqual([0.9, 0.7, 0.5, 0.5, 1.8, 0.9, 0.9, 1.8]);
  });

  it('multiplies points by weight and skips subjects without points', () => {
    const db = fresh();
    ['A', 'B', 'C'].forEach((n) => repo.addSubject(db, n));
    const [a, b] = repo.getState(db).subjects;
    repo.updateSubject(db, a.id, { points: 10, weight: 3 });
    repo.updateSubject(db, b.id, { points: 10 });
    expect(emphases(db)).toEqual([1.5, 0.5]);
  });

  it('uses weight alone without points, and nothing without either', () => {
    const db = fresh();
    ['A', 'B'].forEach((n) => repo.addSubject(db, n));
    expect(emphases(db)).toEqual([]);
    repo.updateSubject(db, repo.getState(db).subjects[0].id, { weight: 2 });
    expect(emphases(db)).toEqual([1]);
  });
});
