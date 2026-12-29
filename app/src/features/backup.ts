import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { SQLiteDatabase } from 'expo-sqlite';

import { today } from '@/lib/dates';
import { Problem } from '@/lib/problem';

import { type LockedText, lockText, unlockText } from './backup-lock';
import { type LedgerData, loadAll } from './ledger/db';

/** Marks our own files. Backups made before the rename carry the first name and still open. */
const APP = 'paket-basi';
const FIRST_NAME = 'kurye-defteri';
const NOT_A_BACKUP = 'Bu dosya bu uygulamanın yedeği değil.';

// Version 1 holds the data as it is; version 2 holds a version 1 file locked with a password.
type BackupFile = { app?: string; version?: number; data?: Partial<LedgerData>; locked?: LockedText };

/** `password`: null writes a readable file. */
export async function exportBackup(db: SQLiteDatabase, password: string | null): Promise<void> {
  const plain = JSON.stringify({ app: APP, version: 1, exportedAt: new Date().toISOString(), data: await loadAll(db) });
  const text = password ? JSON.stringify({ app: APP, version: 2, locked: await lockText(plain, password) }) : plain;
  const file = new File(Paths.cache, `paket-basi-yedek-${today()}.json`);
  if (file.exists) file.delete();
  file.create();
  await file.write(text);
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Yedeği kaydet' });
}

/** The text of a file the courier picks, or null when the picker is closed. */
export async function pickBackup(): Promise<string | null> {
  const picked = await File.pickFileAsync({ mimeTypes: ['application/json', 'text/plain', '*/*'] });
  return picked.canceled ? null : picked.result.text();
}

function readFile(text: string): BackupFile {
  let json: BackupFile | null;
  try {
    json = JSON.parse(text) as BackupFile | null;
  } catch {
    json = null;
  }
  if (json?.app !== APP && json?.app !== FIRST_NAME) throw new Problem(NOT_A_BACKUP);
  if (json.version !== 1 && json.version !== 2) {
    throw new Problem('Bu yedek uygulamanın daha yeni bir sürümüyle alınmış. Uygulamayı güncelleyip yeniden dene.');
  }
  return json;
}

/** Whether the file asks for a password. Throws when it is not a backup of this app. */
export function isLocked(text: string): boolean {
  return readFile(text).version === 2;
}

/**
 * Reads a backup file. Fields added after a backup was written (district, shift start, a payment's name) come back empty,
 * so an older file still restores.
 */
export function parseBackup(text: string): LedgerData {
  const { version, data: d } = readFile(text);
  if (version !== 1 || !d || !Array.isArray(d.entries) || !Array.isArray(d.expenses)) throw new Problem(NOT_A_BACKUP);
  return {
    platforms: Array.isArray(d.platforms) ? d.platforms : [],
    entries: d.entries.map((e) => ({ ...e, km: e.km ?? null, area: e.area ?? null, startMinute: e.startMinute ?? null, note: e.note ?? null })),
    expenses: d.expenses.map((x) => ({ ...x, liters: x.liters ?? null, note: x.note ?? null })),
    recurring: Array.isArray(d.recurring) ? d.recurring.map((r) => ({ ...r, endMonth: r.endMonth ?? null, note: r.note ?? null })) : [],
    settings: d.settings && typeof d.settings === 'object' ? d.settings : {},
  };
}

/** `password` is needed only for a locked file. */
export async function openBackup(text: string, password: string): Promise<LedgerData> {
  const { version, locked } = readFile(text);
  if (version === 1) return parseBackup(text);
  if (!locked) throw new Problem(NOT_A_BACKUP);
  let plain: string;
  try {
    plain = await unlockText(locked, password);
  } catch {
    throw new Problem('Parola yanlış ya da dosya bozulmuş.');
  }
  return parseBackup(plain);
}
