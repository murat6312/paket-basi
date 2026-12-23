import type { SQLiteDatabase } from 'expo-sqlite';
import * as StoreReview from 'expo-store-review';

import type { Day } from '@/lib/dates';

import { setSetting } from './ledger/db';

const ASKED = 'degerlendirme';
/** How many different days the app was opened on, and the last of them: "4 2026-12-24". */
const OPENED = 'acilis';
const DAYS_BEFORE_ASKING = 5;

const read = async (db: SQLiteDatabase, key: string) => (await db.getFirstAsync<{ value: string }>('SELECT value FROM setting WHERE key = ?', key))?.value;

async function opened(db: SQLiteDatabase): Promise<{ days: number; last: Day | undefined }> {
  const [days, last] = (await read(db, OPENED))?.split(' ') ?? [];
  return { days: Number(days ?? 0), last };
}

/** Counts the days the app is used on. */
export async function noteOpening(db: SQLiteDatabase, now: Day): Promise<void> {
  const { days, last } = await opened(db);
  if (last !== now) await setSetting(db, OPENED, `${days + 1} ${now}`);
}

/** Asks for a store rating once, right after a record is saved on the fifth day or later. The store decides whether it shows. */
export async function askForReview(db: SQLiteDatabase): Promise<void> {
  if ((await opened(db)).days < DAYS_BEFORE_ASKING || (await read(db, ASKED))) return;
  if (!(await StoreReview.hasAction())) return;
  await setSetting(db, ASKED, '1');
  await StoreReview.requestReview();
}
