import { Directory, File } from 'expo-file-system';
import { defaultDatabaseDirectory, openDatabaseAsync } from 'expo-sqlite';

import { DB_NAME, type LedgerData, migrate, restoreAll } from './db';

/**
 * Starts a new ledger, from a backup or empty, when the present one cannot be opened. The old file is put aside, never
 * deleted: it may still be read by hand.
 */
export async function startNewLedger(backup: LedgerData | null): Promise<void> {
  const path = String(defaultDatabaseDirectory);
  const directory = new Directory(path.startsWith('file:') ? path : `file://${path}`);
  const aside = `bozuk-${Date.now()}-${DB_NAME}`;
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
