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

/**
 * Reads a backup file. Fields added after a backup was written (district, shift start) come back empty,
 * so an older file still restores.
 */
export function parseBackup(text: string): LedgerData {
  const json = JSON.parse(text) as { app?: string; version?: number; data?: Partial<LedgerData> };
  const d = json.data;
  if (json.app !== APP || json.version !== 1 || !d || !Array.isArray(d.entries) || !Array.isArray(d.expenses)) {
    throw new Error('Bu dosya bir Kurye Defteri yedeği değil.');
  }
  return {
    platforms: Array.isArray(d.platforms) ? d.platforms : [],
    entries: d.entries.map((e) => ({ ...e, km: e.km ?? null, area: e.area ?? null, startMinute: e.startMinute ?? null, note: e.note ?? null })),
    expenses: d.expenses.map((x) => ({ ...x, liters: x.liters ?? null, note: x.note ?? null })),
    recurring: Array.isArray(d.recurring) ? d.recurring.map((r) => ({ ...r, endMonth: r.endMonth ?? null })) : [],
    settings: d.settings && typeof d.settings === 'object' ? d.settings : {},
  };
}

/** Returns false when the user cancels the file picker. */
export async function importBackup(db: SQLiteDatabase): Promise<boolean> {
  const picked = await File.pickFileAsync({ mimeTypes: ['application/json', 'text/plain', '*/*'] });
  if (picked.canceled) return false;
  await restoreAll(db, parseBackup(await picked.result.text()));
  return true;
}
