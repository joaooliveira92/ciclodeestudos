import type { Database } from '@sqlite.org/sqlite-wasm';

type Value = string | number | null;

export function rows<T>(db: Database, sql: string, bind?: Value[]): T[] {
  return db.exec({ sql, bind, rowMode: 'object', returnValue: 'resultRows' }) as unknown as T[];
}

export const run = (db: Database, sql: string, ...bind: Value[]) => db.exec({ sql, bind: bind.length ? bind : undefined });

/** Inserts `row` under the column names it carries, which all come from the app's own code. */
export function insert(db: Database, table: string, row: object) {
  const columns = Object.keys(row);
  db.exec({
    sql: `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    bind: Object.values(row) as Value[],
  });
}

export const lastId = (db: Database) => rows<{ id: number }>(db, 'SELECT last_insert_rowid() AS id')[0].id;
