import { deleteDatabaseAsync, openDatabaseAsync } from 'expo-sqlite';

import { DB_NAME, type LedgerData, migrate, restoreAll } from './db';

export const WHY_NOT_OPENED: string | null = 'Gizli sekmede defter açılamaz, normal sekmede aç.';
export const OLD_LEDGER = 'Bu tarayıcıdaki eski kayıtlar silinir, geri gelmez.';
export const DELETES_OLD: boolean = true;

// Only one tab at a time can have the ledger open. The first one holds this lock until it is closed.
let first = false;
navigator.locks.request('defter', () => {
  first = true;
  return new Promise(() => undefined);
});
export const openElsewhere = (): boolean => !first;

/** The database engine does not get over a failed start; the page has to be loaded again. */
export const startAgain: (() => Promise<void>) | null = async () => location.reload();

/** A browser keeps no files that could be put aside. */
export const deletePutAside = (): void => undefined;

export async function startNewLedger(backup: LedgerData | null): Promise<void> {
  await deleteDatabaseAsync(DB_NAME).catch(() => undefined);
  const db = await openDatabaseAsync(DB_NAME, { useNewConnection: true });
  try {
    await migrate(db);
    if (backup) await restoreAll(db, backup);
  } finally {
    await db.closeAsync();
  }
}
