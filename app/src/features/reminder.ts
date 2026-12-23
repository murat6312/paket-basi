import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

const CHANNEL = 'gunluk-hatirlatma';

export const REMINDER_TIMES = ['20:00', '21:00', '22:00', '23:00'];

/** Schedules one daily local notification at "21:00"; "kapali" turns it off. Returns false when permission is refused. */
export async function setDailyReminder(value: string): Promise<boolean> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (value === 'kapali') return true;
  const [hour, minute] = value.split(':').map(Number);
  const { granted } = await Notifications.requestPermissionsAsync();
  if (!granted) return false;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Günlük hatırlatma',
      importance: AndroidImportance.DEFAULT,
    });
  }
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Günü kaydet',
      body: 'Bugünün kazanç ekran görüntülerini ve fişlerini ekle; neti hemen gör.',
      data: { url: '/tara?kaynak=galeri' },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute, channelId: CHANNEL },
  });
  return true;
}
