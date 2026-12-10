import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

const CHANNEL = 'gunluk-hatirlatma';

/** Schedules one daily local notification; `null` turns it off. Returns false when permission is refused. */
export async function setDailyReminder(time: { hour: number; minute: number } | null): Promise<boolean> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!time) return true;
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
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: time.hour, minute: time.minute, channelId: CHANNEL },
  });
  return true;
}
