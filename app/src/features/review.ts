import type { SQLiteDatabase } from 'expo-sqlite';
import * as StoreReview from 'expo-store-review';

import { type LedgerData, setSetting } from './ledger/db';

const ASKED = 'degerlendirme';
const DAYS_BEFORE_ASKING = 10;

/** Asks for a store rating once, after the courier has kept the ledger for a while. The store decides whether it shows. */
export async function askForReview(db: SQLiteDatabase, data: LedgerData): Promise<void> {
  if (data.settings[ASKED] || new Set(data.entries.map((e) => e.day)).size < DAYS_BEFORE_ASKING) return;
  if (!(await StoreReview.hasAction())) return;
  await setSetting(db, ASKED, '1');
  await StoreReview.requestReview();
}
