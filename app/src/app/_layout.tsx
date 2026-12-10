import * as Notifications from 'expo-notifications';
import { router, Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { useEffect } from 'react';

import { DB_NAME, migrate } from '@/features/ledger/db';
import { LedgerProvider } from '@/features/ledger/LedgerProvider';
import { PremiumProvider } from '@/features/premium/PremiumProvider';
import { useColors } from '@/ui/theme';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

/** Opening the daily reminder goes straight to the photo picker. */
function useReminderTap() {
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const url = response.notification.request.content.data?.url;
      if (typeof url === 'string') router.push(url as never);
    });
    return () => sub.remove();
  }, []);
}

export default function RootLayout() {
  const c = useColors();
  useReminderTap();
  return (
    <SQLiteProvider databaseName={DB_NAME} onInit={migrate}>
      <LedgerProvider>
        <PremiumProvider>
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: c.card },
              headerTintColor: c.text,
              contentStyle: { backgroundColor: c.bg },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="kayit" options={{ title: 'Kazanç' }} />
            <Stack.Screen name="masraf" options={{ title: 'Masraf' }} />
            <Stack.Screen name="tara" options={{ title: 'Fotoğraftan ekle' }} />
            <Stack.Screen name="sabit" options={{ title: 'Aylık sabit masraflar' }} />
            <Stack.Screen name="vergi" options={{ title: 'Vergi tahmini' }} />
            <Stack.Screen name="paylas" options={{ title: 'Haftanı paylaş' }} />
            <Stack.Screen name="abonelik" options={{ title: 'Abonelik' }} />
          </Stack>
        </PremiumProvider>
      </LedgerProvider>
    </SQLiteProvider>
  );
}
