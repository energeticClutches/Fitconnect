/** The backup file: what is in it, and how a file is checked before it may replace anything. */

export const BACKUP_FORMAT = 'fitconnect-backup';
export const BACKUP_FORMAT_VERSION = 2;

export type Row = Record<string, string | number | null>;

export interface Backup {
  format: typeof BACKUP_FORMAT;
  formatVersion: number;
  schemaVersion: number;
  exportedAt: string;
  checksum: string;
  tables: Record<string, Row[]>;
  /** The profile photo, which lives outside the database. */
  photo?: string | null;
}

/** FNV-1a. Catches a truncated or edited file; it is not a signature. */
export const checksumOf = (tables: Record<string, Row[]>): string => {
  const text = JSON.stringify(tables);
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
};

export const createBackup = (tables: Record<string, Row[]>, schemaVersion: number, exportedAt: string, photo?: string | null): Backup => ({
  format: BACKUP_FORMAT, formatVersion: BACKUP_FORMAT_VERSION, schemaVersion, exportedAt, checksum: checksumOf(tables), tables, photo: photo ?? null,
});

const isRow = (v: unknown): v is Row =>
  !!v && typeof v === 'object' && !Array.isArray(v) &&
  Object.values(v).every((x) => x === null || typeof x === 'string' || typeof x === 'number');

/** Parses and validates a file. Throws an explanation a person can act on. */
export const parseBackup = (text: string, schemaVersion: number): Backup => {
  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('This file is not a FitConnect backup, or it is damaged.');
  }
  if (data?.format !== BACKUP_FORMAT) {
    throw new Error(
      data?.version === '1.1' && Array.isArray(data?.sessions)
        ? 'This is an export from an older version. It holds only session totals, so there are no sets or exercises in it to restore.'
        : 'This file is not a FitConnect backup.',
    );
  }
  if (data.formatVersion > BACKUP_FORMAT_VERSION || data.schemaVersion > schemaVersion) {
    throw new Error('This backup was made by a newer version of FitConnect. Update the app, then restore it.');
  }
  const tables = data.tables;
  if (!tables || typeof tables !== 'object' || !Object.values(tables).every((t) => Array.isArray(t) && t.every(isRow))) {
    throw new Error('This backup is damaged and cannot be restored.');
  }
  if (checksumOf(tables) !== data.checksum) {
    throw new Error('This backup has been changed or cut short since it was made, so it cannot be restored safely.');
  }
  if (!tables.User?.length) throw new Error('This backup has no profile in it.');
  return data as Backup;
};

export const describeBackup = (b: Backup) => ({
  name: String(b.tables.User[0].username ?? ''),
  exportedAt: b.exportedAt,
  workouts: b.tables.WorkoutSession?.length ?? 0,
  sets: b.tables.ExerciseSet?.length ?? 0,
});
