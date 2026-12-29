import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

/**
 * Opening the daily reminder goes straight to the photo picker. The hook also returns the tap that started the app:
 * on the iPhone it arrives before a listener can be added.
 */
export function ReminderTap() {
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const url = response?.notification.request.content.data?.url;
    if (typeof url !== 'string') return;
    // Forgotten once handled, so tomorrow's reminder counts as a new one.
    Notifications.clearLastNotificationResponse();
    router.push(url as never);
  }, [response]);
  return null;
}
