import type { SQLiteDatabase } from 'expo-sqlite';

import type { Expense, ExpenseType, Platform, RecurringExpense, Source, WorkEntry } from './types';

export const DB_NAME = 'defter.db';

const DEFAULT_PLATFORMS: [string, string][] = [
  ['Trendyol Go', '#F27A1A'],
  ['Yemeksepeti', '#EA004B'],
  ['Getir', '#5D3EBC'],
  ['Migros Hemen', '#FF7F00'],
  ['Diğer', '#868E96'],
];

/** Schema changes are appended here; `user_version` records how many have run. */
const MIGRATIONS: string[] = [
  `
  CREATE TABLE platform (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    color TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1,
    sort INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE work_entry (
    id INTEGER PRIMARY KEY,
    day TEXT NOT NULL,
    platform_id INTEGER REFERENCES platform(id),
    minutes INTEGER NOT NULL DEFAULT 0,
    packages INTEGER NOT NULL DEFAULT 0,
    gross INTEGER NOT NULL DEFAULT 0,
    tips INTEGER NOT NULL DEFAULT 0,
    km REAL,
    note TEXT,
    source TEXT NOT NULL DEFAULT 'elle',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX work_entry_day ON work_entry(day);
  CREATE TABLE expense (
    id INTEGER PRIMARY KEY,
    day TEXT NOT NULL,
    type TEXT NOT NULL,
    amount INTEGER NOT NULL,
    liters REAL,
    note TEXT,
    source TEXT NOT NULL DEFAULT 'elle',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX expense_day ON expense(day);
  CREATE TABLE recurring_expense (
    id INTEGER PRIMARY KEY,
    type TEXT NOT NULL,
    amount INTEGER NOT NULL,
    start_month TEXT NOT NULL,
    end_month TEXT
  );
  CREATE TABLE setting (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
  `,
  // District and shift start: the Compare tab ranks districts and times of day by net per hour.
  `
  ALTER TABLE work_entry ADD COLUMN area TEXT;
  ALTER TABLE work_entry ADD COLUMN start_minute INTEGER;
  `,
  // The name of a monthly payment that is none of the listed kinds.
  'ALTER TABLE recurring_expense ADD COLUMN note TEXT;',
];

export async function migrate(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const version = row?.user_version ?? 0;
  for (let v = version; v < MIGRATIONS.length; v++) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[v]);
      if (v === 0) {
        for (const [i, [name, color]] of DEFAULT_PLATFORMS.entries()) {
          await db.runAsync('INSERT INTO platform (name, color, sort) VALUES (?, ?, ?)', name, color, i);
        }
      }
      await db.execAsync(`PRAGMA user_version = ${v + 1}`);
    });
  }
}

/** Brings the ledger up to date at the start. One that fails is closed, so that a new try really opens it again. */
export async function openLedger(db: SQLiteDatabase): Promise<void> {
  try {
    await migrate(db);
  } catch (e) {
    await db.closeAsync().catch(() => {});
    throw e;
  }
}

type PlatformRow = { id: number; name: string; color: string; active: number };
type WorkRow = {
  id: number;
  day: string;
  platform_id: number | null;
  minutes: number;
  packages: number;
  gross: number;
  tips: number;
  km: number | null;
  area: string | null;
  start_minute: number | null;
  note: string | null;
  source: Source;
};
type ExpenseRow = {
  id: number;
  day: string;
  type: ExpenseType;
  amount: number;
  liters: number | null;
  note: string | null;
  source: Source;
};
type RecurringRow = { id: number; type: ExpenseType; amount: number; start_month: string; end_month: string | null; note: string | null };

export type LedgerData = {
  platforms: Platform[];
  entries: WorkEntry[];
  expenses: Expense[];
  recurring: RecurringExpense[];
  settings: Record<string, string>;
};

/** A courier logs a few hundred rows a year, so everything is loaded at once and summarized in memory. */
export async function loadAll(db: SQLiteDatabase): Promise<LedgerData> {
  const [platforms, entries, expenses, recurring, settings] = await Promise.all([
    db.getAllAsync<PlatformRow>('SELECT id, name, color, active FROM platform ORDER BY sort, id'),
    db.getAllAsync<WorkRow>('SELECT * FROM work_entry ORDER BY day DESC, id DESC'),
    db.getAllAsync<ExpenseRow>('SELECT * FROM expense ORDER BY day DESC, id DESC'),
    db.getAllAsync<RecurringRow>('SELECT * FROM recurring_expense ORDER BY start_month DESC, id DESC'),
    db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM setting'),
  ]);
  return {
    platforms: platforms.map((p) => ({ id: p.id, name: p.name, color: p.color, active: p.active === 1 })),
    entries: entries.map((r) => ({
      id: r.id,
      day: r.day,
      platformId: r.platform_id,
      minutes: r.minutes,
      packages: r.packages,
      gross: r.gross,
      tips: r.tips,
      km: r.km,
      area: r.area,
      startMinute: r.start_minute,
      note: r.note,
      source: r.source,
    })),
    expenses: expenses.map((r) => ({
      id: r.id,
      day: r.day,
      type: r.type,
      amount: r.amount,
      liters: r.liters,
      note: r.note,
      source: r.source,
    })),
    recurring: recurring.map((r) => ({
      id: r.id,
      type: r.type,
      amount: r.amount,
      startMonth: r.start_month,
      endMonth: r.end_month,
      note: r.note,
    })),
    settings: Object.fromEntries(settings.map((s) => [s.key, s.value])),
  };
}

export type NewWorkEntry = Omit<WorkEntry, 'id'>;
export type NewExpense = Omit<Expense, 'id'>;
export type NewRecurring = Omit<RecurringExpense, 'id'>;

export async function saveWorkEntry(db: SQLiteDatabase, e: NewWorkEntry, id?: number): Promise<void> {
  const values = [e.day, e.platformId, e.minutes, e.packages, e.gross, e.tips, e.km, e.area, e.startMinute, e.note, e.source] as const;
  if (id) {
    await db.runAsync(
      'UPDATE work_entry SET day=?, platform_id=?, minutes=?, packages=?, gross=?, tips=?, km=?, area=?, start_minute=?, note=?, source=? WHERE id=?',
      ...values,
      id,
    );
  } else {
    await db.runAsync(
      'INSERT INTO work_entry (day, platform_id, minutes, packages, gross, tips, km, area, start_minute, note, source) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
      ...values,
    );
  }
}

export async function saveExpense(db: SQLiteDatabase, x: NewExpense, id?: number): Promise<void> {
  const values = [x.day, x.type, x.amount, x.liters, x.note, x.source] as const;
  if (id) {
    await db.runAsync('UPDATE expense SET day=?, type=?, amount=?, liters=?, note=?, source=? WHERE id=?', ...values, id);
  } else {
    await db.runAsync('INSERT INTO expense (day, type, amount, liters, note, source) VALUES (?,?,?,?,?,?)', ...values);
  }
}

export async function saveRecurring(db: SQLiteDatabase, r: NewRecurring, id?: number): Promise<void> {
  const values = [r.type, r.amount, r.startMonth, r.endMonth, r.note] as const;
  if (id) {
    await db.runAsync('UPDATE recurring_expense SET type=?, amount=?, start_month=?, end_month=?, note=? WHERE id=?', ...values, id);
  } else {
    await db.runAsync('INSERT INTO recurring_expense (type, amount, start_month, end_month, note) VALUES (?,?,?,?,?)', ...values);
  }
}

export async function deleteRow(db: SQLiteDatabase, table: 'work_entry' | 'expense' | 'recurring_expense', id: number) {
  await db.runAsync(`DELETE FROM ${table} WHERE id = ?`, id);
}

export async function addPlatform(db: SQLiteDatabase, name: string): Promise<number> {
  const r = await db.runAsync(
    'INSERT INTO platform (name, color, sort) VALUES (?, ?, (SELECT COALESCE(MAX(sort), 0) + 1 FROM platform))',
    name,
    '#495057',
  );
  return r.lastInsertRowId;
}

export async function setPlatformActive(db: SQLiteDatabase, id: number, active: boolean) {
  await db.runAsync('UPDATE platform SET active = ? WHERE id = ?', active ? 1 : 0, id);
}

export async function setSetting(db: SQLiteDatabase, key: string, value: string) {
  await db.runAsync('INSERT INTO setting (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, value);
}

/** Replaces all data with a backup, in one transaction. */
export async function restoreAll(db: SQLiteDatabase, data: LedgerData): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.execAsync('DELETE FROM work_entry; DELETE FROM expense; DELETE FROM recurring_expense; DELETE FROM setting; DELETE FROM platform;');
    for (const [i, p] of data.platforms.entries()) {
      await db.runAsync('INSERT INTO platform (id, name, color, active, sort) VALUES (?,?,?,?,?)', p.id, p.name, p.color, p.active ? 1 : 0, i);
    }
    for (const e of data.entries) await saveWorkEntry(db, e);
    for (const x of data.expenses) await saveExpense(db, x);
    for (const r of data.recurring) await saveRecurring(db, r);
    for (const [k, v] of Object.entries(data.settings)) await setSetting(db, k, v);
  });
}
