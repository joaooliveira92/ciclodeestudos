import type { Database } from '@sqlite.org/sqlite-wasm';
import type { AppState, Config, Day, MoveDirection, Subject, SubjectPatch } from './types';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS daily_availability (
  day_index INTEGER PRIMARY KEY CHECK (day_index BETWEEN 0 AND 6),
  day_label TEXT NOT NULL UNIQUE,
  net_hours REAL NOT NULL DEFAULT 0 CHECK (net_hours >= 0)
);

CREATE TABLE IF NOT EXISTS cycle_config (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  cycle_divisor REAL NOT NULL DEFAULT 3.0 CHECK (cycle_divisor > 0),
  target_subject_count INTEGER CHECK (target_subject_count IS NULL OR target_subject_count > 0),
  ideal_min_minutes INTEGER NOT NULL DEFAULT 50,
  ideal_max_minutes INTEGER NOT NULL DEFAULT 90
);

CREATE TABLE IF NOT EXISTS subjects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL DEFAULT '',
  emphasis REAL NOT NULL DEFAULT 1.0 CHECK (emphasis >= 0.5 AND emphasis <= 2.0),
  sort_order INTEGER NOT NULL DEFAULT 0
);
`;

const DEFAULT_DAYS: [label: string, hours: number][] = [
  ['Segunda', 8],
  ['Terça', 2],
  ['Quarta', 2],
  ['Quinta', 2],
  ['Sexta', 2],
  ['Sábado', 2],
  ['Domingo', 2],
];

function seed(db: Database) {
  DEFAULT_DAYS.forEach(([label, hours], index) => {
    db.exec({
      sql: 'INSERT OR IGNORE INTO daily_availability (day_index, day_label, net_hours) VALUES (?, ?, ?)',
      bind: [index, label, hours],
    });
  });
  db.exec('INSERT OR IGNORE INTO cycle_config (id) VALUES (1)');
}

export function migrate(db: Database) {
  db.transaction(() => {
    db.exec(SCHEMA);
    seed(db);
  });
}

function rows<T>(db: Database, sql: string): T[] {
  return db.exec({ sql, rowMode: 'object', returnValue: 'resultRows' }) as unknown as T[];
}

const orderedSubjects = (db: Database) =>
  rows<Subject>(db, 'SELECT id, name, emphasis, sort_order FROM subjects ORDER BY sort_order ASC, id ASC');

export function getState(db: Database): AppState {
  return {
    days: rows<Day>(db, 'SELECT day_index, day_label, net_hours FROM daily_availability ORDER BY day_index'),
    config: rows<Config>(
      db,
      `SELECT cycle_divisor, target_subject_count, ideal_min_minutes, ideal_max_minutes
       FROM cycle_config WHERE id = 1`,
    )[0],
    subjects: orderedSubjects(db),
  };
}

export function updateDay(db: Database, dayIndex: number, netHours: number) {
  db.exec({ sql: 'UPDATE daily_availability SET net_hours = ? WHERE day_index = ?', bind: [netHours, dayIndex] });
}

export function updateConfig(db: Database, patch: Pick<Config, 'target_subject_count'>) {
  db.exec({ sql: 'UPDATE cycle_config SET target_subject_count = ? WHERE id = 1', bind: [patch.target_subject_count] });
}

export function addSubject(db: Database) {
  db.exec('INSERT INTO subjects (sort_order) SELECT COALESCE(MAX(sort_order) + 1, 0) FROM subjects');
}

export function updateSubject(db: Database, id: number, patch: SubjectPatch) {
  db.transaction(() => {
    if (patch.name !== undefined) {
      db.exec({ sql: 'UPDATE subjects SET name = ? WHERE id = ?', bind: [patch.name, id] });
    }
    if (patch.emphasis !== undefined) {
      db.exec({ sql: 'UPDATE subjects SET emphasis = ? WHERE id = ?', bind: [patch.emphasis, id] });
    }
  });
}

function writeOrder(db: Database, ids: number[]) {
  ids.forEach((id, position) => {
    db.exec({ sql: 'UPDATE subjects SET sort_order = ? WHERE id = ?', bind: [position, id] });
  });
}

export function moveSubject(db: Database, id: number, direction: MoveDirection) {
  db.transaction(() => {
    const ids = orderedSubjects(db).map((s) => s.id);
    const from = ids.indexOf(id);
    const to = from + direction;
    if (from < 0 || to < 0 || to >= ids.length) return;
    [ids[from], ids[to]] = [ids[to], ids[from]];
    writeOrder(db, ids);
  });
}

export function deleteSubject(db: Database, id: number) {
  db.transaction(() => {
    db.exec({ sql: 'DELETE FROM subjects WHERE id = ?', bind: [id] });
    writeOrder(db, orderedSubjects(db).map((s) => s.id));
  });
}

export function resetDefaults(db: Database) {
  db.transaction(() => {
    db.exec('DELETE FROM daily_availability; DELETE FROM cycle_config; DELETE FROM subjects;');
    seed(db);
  });
}
