import { type Day, fromDay } from '@/lib/dates';

import { firstRecordDay } from './ledger/calc';
import type { LedgerData } from './ledger/db';

/** The day the courier last saved a backup. */
export const BACKUP_SETTING = 'son_yedek';
/** The day the reminder card was put off. */
export const BACKUP_LATER_SETTING = 'yedek_sonra';

const REMIND_AFTER = 30;

const daysBetween = (a: Day, b: Day) => Math.round((fromDay(b).getTime() - fromDay(a).getTime()) / 86_400_000);

/** "Bugün", "12 gün önce", or null when there is no backup yet. */
export function lastBackup(settings: Record<string, string>, now: Day): string | null {
  const day = settings[BACKUP_SETTING];
  if (!day) return null;
  const n = daysBetween(day, now);
  return n <= 0 ? 'Bugün' : n === 1 ? 'Dün' : `${n} gün önce`;
}

/** After 30 days with records that are in no backup; put off, it comes back 30 days later. */
export function backupDue(data: LedgerData, now: Day): boolean {
  const since = [data.settings[BACKUP_SETTING] ?? firstRecordDay(data.entries, data.expenses), data.settings[BACKUP_LATER_SETTING]];
  const from = since.reduce<Day | null>((latest, d) => (d && (!latest || d > latest) ? d : latest), null);
  return from != null && data.entries.length + data.expenses.length > 0 && daysBetween(from, now) >= REMIND_AFTER;
}
