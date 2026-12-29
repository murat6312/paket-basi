import { deleteDatabaseAsync, openDatabaseAsync } from 'expo-sqlite';

import { DB_NAME, type LedgerData, migrate, restoreAll } from './db';

export const WHY_NOT_OPENED: string | null =
  'Uygulama başka bir sekmede de açıksa onu kapat. Gizli sekmede defter açılamaz, normal sekmede aç.';
export const OLD_LEDGER = 'Bu tarayıcıdaki eski kayıtlar silinir.';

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
