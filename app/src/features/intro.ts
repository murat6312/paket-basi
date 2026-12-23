import type { LedgerData } from './ledger/db';

export const INTRO_SETTING = 'tanitim';

/** The introduction is for a new, empty ledger; a restored or older one goes straight to the numbers. */
export function needsIntro(data: LedgerData): boolean {
  return data.settings[INTRO_SETTING] !== '1' && data.entries.length === 0 && data.expenses.length === 0 && data.recurring.length === 0;
}
