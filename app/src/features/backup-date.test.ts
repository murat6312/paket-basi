import { backupDue, lastBackup } from './backup-date';
import type { LedgerData } from './ledger/db';

const ledger = (firstDay: string | null, settings: Record<string, string> = {}): LedgerData => ({
  platforms: [],
  entries: firstDay ? [{ id: 1, day: firstDay, platformId: 1, minutes: 0, packages: 0, gross: 100, tips: 0, km: null, area: null, startMinute: null, note: null, source: 'elle' }] : [],
  expenses: [],
  recurring: [],
  settings,
});

test('the last backup in words', () => {
  expect(lastBackup({}, '2026-12-24')).toBeNull();
  expect(lastBackup({ son_yedek: '2026-12-24' }, '2026-12-24')).toBe('Bugün');
  expect(lastBackup({ son_yedek: '2026-12-12' }, '2026-12-24')).toBe('12 gün önce');
});

test('asks after 30 days of records without a backup', () => {
  expect(backupDue(ledger(null), '2026-12-24')).toBe(false);
  expect(backupDue(ledger('2026-11-25'), '2026-12-24')).toBe(false);
  expect(backupDue(ledger('2026-11-24'), '2026-12-24')).toBe(true);
});

test('waits another 30 days after a backup, and after it was put off', () => {
  expect(backupDue(ledger('2026-01-01', { son_yedek: '2026-12-01' }), '2026-12-24')).toBe(false);
  expect(backupDue(ledger('2026-01-01', { son_yedek: '2026-11-01' }), '2026-12-24')).toBe(true);
  expect(backupDue(ledger('2026-01-01', { son_yedek: '2026-11-01', yedek_sonra: '2026-12-02' }), '2026-12-24')).toBe(false);
});
