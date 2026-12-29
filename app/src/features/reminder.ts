import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import type { LedgerData } from './ledger/db';
import { planReminders, REMINDER_OFF } from './reminder-plan';

/** False in the browser version, which cannot remind. */
export const REMINDERS: boolean = true;
const CHANNEL = 'gunluk-hatirlatma';

export const REMINDER_SETTING = 'hatirlatma';
export const readReminder = (settings: Record<string, string>) => settings[REMINDER_SETTING] ?? REMINDER_OFF;

export const remindersAllowed = async () => (await Notifications.getPermissionsAsync()).granted;
/**
 * Asks for the permission; the phone shows its question only until it is refused. Not asked when it is there already:
 * Android opens an unseen screen for it, which held up the choice and swallowed the next tap.
 */
export const askForReminders = async () => (await remindersAllowed()) || (await Notifications.requestPermissionsAsync()).granted;

let last: Promise<void> = Promise.resolve();

/**
 * Replaces the waiting reminders with the next ones. Done at every opening and every change of the ledger, so a day
 * with an earning is left out and the three start anew. One at a time: two at once would each add their own.
 */
export function setReminders(data: LedgerData): void {
  last = last.then(() => replaceReminders(data)).catch(() => {});
}

async function replaceReminders(data: LedgerData): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  const plan = planReminders(readReminder(data.settings), new Set(data.entries.map((e) => e.day)), new Date());
  if (plan.length === 0 || !(await remindersAllowed())) return;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Günlük hatırlatma', importance: AndroidImportance.DEFAULT });
  }
  for (const { at, title, body } of plan) {
    await Notifications.scheduleNotificationAsync({
      content: { title, body, data: { url: '/tara?kaynak=galeri' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
    });
  }
}
