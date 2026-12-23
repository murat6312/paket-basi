import * as ImagePicker from 'expo-image-picker';
import * as Notifications from 'expo-notifications';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { DB_NAME, migrate } from '@/features/ledger/db';
import { LedgerProvider } from '@/features/ledger/LedgerProvider';
import { PremiumProvider } from '@/features/premium/PremiumProvider';
import { FONT, useColors } from '@/ui/theme';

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
function ReminderTap() {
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

/** Android may close the app while its camera is open; the photo then waits here at the next start. */
function PhotoLeftBehind() {
  useEffect(() => {
    ImagePicker.getPendingResultAsync().then((result) => {
      if (!result || !('assets' in result) || !result.assets?.length) return;
      const taken = result.assets.map((a) => ({ uri: a.uri, fileName: a.fileName, exif: a.exif && { DateTimeOriginal: a.exif.DateTimeOriginal, DateTime: a.exif.DateTime } }));
      router.push({ pathname: '/tara', params: { cekilen: JSON.stringify(taken) } });
    });
  }, []);
  return null;
}

export default function RootLayout() {
  const c = useColors();
  const scheme = useColorScheme();
  return (
    // Without it the iPhone keeps the title bar's clock and battery black on the dark theme.
    <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
      <SQLiteProvider databaseName={DB_NAME} onInit={migrate}>
        <LedgerProvider>
          <PremiumProvider>
            {/* Dark clock and battery icons on the light theme, light ones on the dark theme. */}
            <StatusBar style="auto" />
            <Stack
              screenOptions={{
                headerStyle: { backgroundColor: c.bg },
                headerShadowVisible: false,
                headerTintColor: c.text,
                headerTitleStyle: { fontFamily: FONT, fontWeight: '700' },
                headerBackButtonDisplayMode: 'minimal',
                contentStyle: { backgroundColor: c.bg },
              }}
            >
              {/* The title is what the iPhone's back button is called when it is read aloud or held down. */}
              <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Ana ekran' }} />
              <Stack.Screen name="kayit" options={{ title: 'Kazanç' }} />
              <Stack.Screen name="masraf" options={{ title: 'Masraf' }} />
              <Stack.Screen name="tara" options={{ title: 'Fotoğraftan ekle' }} />
              <Stack.Screen name="sabit" options={{ title: 'Aylık ödemeler' }} />
              <Stack.Screen name="odeme" options={{ title: 'Aylık ödeme' }} />
              <Stack.Screen name="vergi" options={{ title: 'Vergi tahmini' }} />
              <Stack.Screen name="paylas" options={{ title: 'Haftanı paylaş' }} />
              <Stack.Screen name="yedek" options={{ title: 'Yedek' }} />
              <Stack.Screen name="tanitim" options={{ headerShown: false, gestureEnabled: false }} />
              <Stack.Screen name="abonelik" options={{ title: 'Abonelik' }} />
            </Stack>
            <ReminderTap />
            <PhotoLeftBehind />
          </PremiumProvider>
        </LedgerProvider>
      </SQLiteProvider>
    </ThemeProvider>
  );
}
