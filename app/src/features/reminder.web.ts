import type { LedgerData } from './ledger/db';
import { REMINDER_OFF } from './reminder-plan';

// A web page cannot set a reminder for later; its settings are hidden. A restored backup keeps the choice for the app.
export const REMINDERS = false;
export const REMINDER_SETTING = 'hatirlatma';
export const readReminder = (settings: Record<string, string>) => settings[REMINDER_SETTING] ?? REMINDER_OFF;
export const remindersAllowed = async () => false;
export const askForReminders = async () => false;
export const setReminders = (_: LedgerData): void => undefined;
