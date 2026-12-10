import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { SQLiteDatabase } from 'expo-sqlite';

import { today } from '@/lib/dates';

import { type LedgerData, loadAll, restoreAll } from './ledger/db';

const APP = 'kurye-defteri';

export async function exportBackup(db: SQLiteDatabase): Promise<void> {
  const data = await loadAll(db);
  const file = new File(Paths.cache, `kurye-defteri-yedek-${today()}.json`);
  if (file.exists) file.delete();
  file.create();
  await file.write(JSON.stringify({ app: APP, version: 1, exportedAt: new Date().toISOString(), data }));
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Yedeği kaydet' });
}

export function parseBackup(text: string): LedgerData {
  const json = JSON.parse(text) as { app?: string; version?: number; data?: LedgerData };
  const d = json.data;
  if (json.app !== APP || json.version !== 1 || !d || !Array.isArray(d.entries) || !Array.isArray(d.expenses)) {
    throw new Error('Bu dosya bir Kurye Defteri yedeği değil.');
  }
  return d;
}

/** Returns false when the user cancels the file picker. */
export async function importBackup(db: SQLiteDatabase): Promise<boolean> {
  const picked = await File.pickFileAsync({ mimeTypes: ['application/json', 'text/plain', '*/*'] });
  if (picked.canceled) return false;
  await restoreAll(db, parseBackup(await picked.result.text()));
  return true;
}
