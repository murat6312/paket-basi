// Runs the real schema and queries against Node's built-in SQLite (node:sqlite, Node 22.5 or newer).
// On an older Node the module is missing and these tests are skipped.
import type { SQLiteDatabase } from 'expo-sqlite';

import { loadAll, migrate, restoreAll, saveExpense, saveRecurring, saveWorkEntry, setSetting, type NewWorkEntry } from './db';

type Raw = {
  exec(sql: string): void;
  prepare(sql: string): {
    get(...params: unknown[]): unknown;
    all(...params: unknown[]): unknown[];
    run(...params: unknown[]): { lastInsertRowid: number | bigint; changes: number | bigint };
  };
};

type Sqlite = { DatabaseSync: new (path: string) => Raw };
type NodeProcess = { getBuiltinModule?: (id: string) => unknown };

const lib = ((globalThis as { process?: NodeProcess }).process?.getBuiltinModule?.('node:sqlite') ?? null) as Sqlite | null;

/** The few expo-sqlite calls db.ts makes, on top of an in-memory database. */
function open(): { db: SQLiteDatabase; raw: Raw } {
  const raw = new lib!.DatabaseSync(':memory:');
  const db = {
    execAsync: async (sql: string) => raw.exec(sql),
    getFirstAsync: async (sql: string, ...params: unknown[]) => raw.prepare(sql).get(...params) ?? null,
    getAllAsync: async (sql: string, ...params: unknown[]) => raw.prepare(sql).all(...params),
    runAsync: async (sql: string, ...params: unknown[]) => {
      const r = raw.prepare(sql).run(...params);
      return { lastInsertRowId: Number(r.lastInsertRowid), changes: Number(r.changes) };
    },
    withTransactionAsync: async (task: () => Promise<void>) => {
      raw.exec('BEGIN');
      try {
        await task();
        raw.exec('COMMIT');
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      }
    },
  };
  return { db: db as unknown as SQLiteDatabase, raw };
}

/** The work_entry table as the first release created it, before district and start time existed. */
const FIRST_RELEASE = `
  CREATE TABLE platform (id INTEGER PRIMARY KEY, name TEXT NOT NULL, color TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE work_entry (
    id INTEGER PRIMARY KEY, day TEXT NOT NULL, platform_id INTEGER REFERENCES platform(id),
    minutes INTEGER NOT NULL DEFAULT 0, packages INTEGER NOT NULL DEFAULT 0, gross INTEGER NOT NULL DEFAULT 0, tips INTEGER NOT NULL DEFAULT 0,
    km REAL, note TEXT, source TEXT NOT NULL DEFAULT 'elle', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE expense (id INTEGER PRIMARY KEY, day TEXT NOT NULL, type TEXT NOT NULL, amount INTEGER NOT NULL, liters REAL, note TEXT, source TEXT NOT NULL DEFAULT 'elle', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE recurring_expense (id INTEGER PRIMARY KEY, type TEXT NOT NULL, amount INTEGER NOT NULL, start_month TEXT NOT NULL, end_month TEXT);
  CREATE TABLE setting (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  INSERT INTO platform (id, name, color, sort) VALUES (1, 'Getir', '#5D3EBC', 0);
  INSERT INTO work_entry (day, platform_id, minutes, packages, gross, tips, km, note, source) VALUES ('2026-12-01', 1, 480, 30, 200000, 5000, 92.5, 'yağmurlu', 'foto');
  PRAGMA user_version = 1;
`;

const entry: NewWorkEntry = {
  day: '2026-12-10',
  platformId: 1,
  minutes: 540,
  packages: 38,
  gross: 245000,
  tips: 12000,
  km: 110,
  area: 'Kadıköy',
  startMinute: 18 * 60 + 30,
  note: null,
  source: 'elle',
};

const test = lib ? it : it.skip;

describe('database', () => {
  test('a new install gets the default platforms and stores district and start time', async () => {
    const { db } = open();
    await migrate(db);
    await saveWorkEntry(db, entry);
    const data = await loadAll(db);
    expect(data.platforms.map((p) => p.name)).toEqual(['Trendyol Go', 'Yemeksepeti', 'Getir', 'Migros Hemen', 'Diğer']);
    expect(data.entries).toEqual([{ id: 1, ...entry }]);
  });

  test('an update from the first release keeps every record and leaves the new fields empty', async () => {
    const { db, raw } = open();
    raw.exec(FIRST_RELEASE);
    await migrate(db);
    const data = await loadAll(db);
    expect(data.platforms.map((p) => p.name)).toEqual(['Getir']);
    expect(data.entries).toEqual([
      { id: 1, day: '2026-12-01', platformId: 1, minutes: 480, packages: 30, gross: 200000, tips: 5000, km: 92.5, area: null, startMinute: null, note: 'yağmurlu', source: 'foto' },
    ]);
    await saveWorkEntry(db, { ...data.entries[0], area: 'Üsküdar', startMinute: 600 }, 1);
    expect((await loadAll(db)).entries[0]).toMatchObject({ id: 1, area: 'Üsküdar', startMinute: 600, note: 'yağmurlu' });
  });

  test('opening the app again changes nothing', async () => {
    const { db } = open();
    await migrate(db);
    await saveWorkEntry(db, entry);
    await migrate(db);
    const data = await loadAll(db);
    expect(data.platforms).toHaveLength(5);
    expect(data.entries).toHaveLength(1);
  });

  test('restoring a backup replaces everything, district and start time included', async () => {
    const source = open().db;
    await migrate(source);
    await saveWorkEntry(source, entry);
    await saveExpense(source, { day: '2026-12-10', type: 'yakit', amount: 39997, liters: 7.812, note: null, source: 'foto' });
    await saveRecurring(source, { type: 'bagkur', amount: 1200000, startMonth: '2026-11', endMonth: null, note: null });
    await setSetting(source, 'vergi', 'gercek');
    const backup = await loadAll(source);

    const target = open().db;
    await migrate(target);
    await saveWorkEntry(target, { ...entry, day: '2026-12-11', area: null });
    await restoreAll(target, backup);
    expect(await loadAll(target)).toEqual(backup);
  });
});
