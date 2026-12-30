import { Directory, File } from 'expo-file-system';
import { defaultDatabaseDirectory, openDatabaseAsync } from 'expo-sqlite';

import { DB_NAME, type LedgerData, migrate, restoreAll } from './db';

function ledgerDirectory(): Directory {
  const path = String(defaultDatabaseDirectory);
  return new Directory(path.startsWith('file:') ? path : `file://${path}`);
}

/** What the browser version adds to the error screen; the phone has nothing to add. */
export const WHY_NOT_OPENED: string | null = null;
export const openElsewhere = (): boolean => false;
export const startAgain: (() => Promise<void>) | null = null;
export const OLD_LEDGER = 'Şimdiki defter dosyası silinmez, kenara alınır.';
export const DELETES_OLD: boolean = false;

const ASIDE = 'bozuk-';

/** Files put aside hold records too, so they go when the courier erases everything. */
export function deletePutAside(): void {
  for (const file of ledgerDirectory().list()) {
    if (file.name.startsWith(ASIDE)) file.delete();
  }
}

/**
 * Starts a new ledger, from a backup or empty, when the present one cannot be opened. The old file is put aside, never
 * deleted: it may still be read by hand.
 */
export async function startNewLedger(backup: LedgerData | null): Promise<void> {
  const directory = ledgerDirectory();
  const aside = `${ASIDE}${Date.now()}-${DB_NAME}`;
  for (const end of ['', '-wal', '-shm']) {
    const file = new File(directory, DB_NAME + end);
    if (file.exists) await file.move(new File(directory, aside + end));
  }
  const db = await openDatabaseAsync(DB_NAME, { useNewConnection: true });
  try {
    await migrate(db);
    if (backup) await restoreAll(db, backup);
  } finally {
    await db.closeAsync();
  }
}
