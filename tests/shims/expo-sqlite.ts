/** The synchronous half of expo-sqlite, on top of node:sqlite. Every open is a fresh in-memory file. */
import { DatabaseSync } from 'node:sqlite';

const args = (params: any): any[] =>
  (params === undefined ? [] : Array.isArray(params) ? params : [params]).map((p: any) =>
    p === undefined ? null : typeof p === 'boolean' ? Number(p) : p,
  );

export class SQLiteDatabase {
  readonly raw = new DatabaseSync(':memory:', { enableDoubleQuotedStringLiterals: true });

  execSync(sql: string) {
    this.raw.exec(sql);
  }
  runSync(sql: string, params?: any) {
    const r = this.raw.prepare(sql).run(...args(params));
    return { lastInsertRowId: Number(r.lastInsertRowid), changes: Number(r.changes) };
  }
  getAllSync<T>(sql: string, params?: any): T[] {
    return this.raw.prepare(sql).all(...args(params)).map((r) => ({ ...r })) as T[];
  }
  getFirstSync<T>(sql: string, params?: any): T | null {
    const row = this.raw.prepare(sql).get(...args(params));
    return row ? ({ ...row } as T) : null;
  }
  prepareSync(sql: string) {
    const stmt = this.raw.prepare(sql);
    return { executeSync: (params?: any) => stmt.run(...args(params)), finalizeSync() {} };
  }
  withTransactionSync(fn: () => void) {
    this.raw.exec('BEGIN');
    try {
      fn();
      this.raw.exec('COMMIT');
    } catch (e) {
      this.raw.exec('ROLLBACK');
      throw e;
    }
  }
}

export const openDatabaseSync = (_name: string) => new SQLiteDatabase();
