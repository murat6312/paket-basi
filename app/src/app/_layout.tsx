import * as ImagePicker from 'expo-image-picker';
import * as Notifications from 'expo-notifications';
import * as SplashScreen from 'expo-splash-screen';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, useColorScheme } from 'react-native';
import { KeyboardProvider } from 'react-native-keyboard-controller';

import { DB_NAME, openLedger } from '@/features/ledger/db';
import { LedgerProvider, useLedger } from '@/features/ledger/LedgerProvider';
import { PremiumProvider } from '@/features/premium/PremiumProvider';
import { watchErrors } from '@/features/problems';
import { setReminders } from '@/features/reminder';
import { ErrorScreen } from '@/ui/ErrorScreen';
import { FONT, useColors } from '@/ui/theme';
import { ToastHost } from '@/ui/Toast';
import { takeShortcut } from '../../modules/shortcuts';

watchErrors();
SplashScreen.preventAutoHideAsync();

/** A link that opens a form puts the tabs under it: back leads there instead of out of the app. */
export const unstable_settings = { anchor: '(tabs)' };

/** expo-router shows it in place of the app when something below breaks. */
export { ErrorScreen as ErrorBoundary };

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

/** Sets the next reminders at every opening and after every change of the ledger; also after a backup is restored. */
function Reminders() {
  const { data } = useLedger();
  useEffect(() => {
    if (!data) return;
    setReminders(data);
    const front = AppState.addEventListener('change', (state) => state === 'active' && setReminders(data));
    return () => front.remove();
  }, [data]);
  return null;
}

/** A shortcut from holding the app's icon on the iPhone; on Android it opens its screen by itself. */
function ShortcutTap() {
  useEffect(() => {
    const go = () => {
      const url = takeShortcut();
      if (url) router.push(url.replace('kuryedefteri:/', '') as never);
    };
    go();
    const front = AppState.addEventListener('change', (state) => state === 'active' && go());
    return () => front.remove();
  }, []);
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
      <KeyboardProvider>
        <SQLiteProvider databaseName={DB_NAME} onInit={openLedger}>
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
                <Stack.Screen name="platformlar" options={{ title: 'Platformların' }} />
                <Stack.Screen name="platform" options={{ title: 'Platform' }} />
                <Stack.Screen name="metin" options={{ title: '' }} />
                <Stack.Screen name="lisanslar" options={{ title: 'Açık kaynak lisansları' }} />
                <Stack.Screen name="tanitim" options={{ headerShown: false, gestureEnabled: false }} />
                <Stack.Screen name="abonelik" options={{ title: 'Abonelik' }} />
                <Stack.Screen name="+not-found" options={{ headerShown: false }} />
              </Stack>
              <ToastHost />
              <Reminders />
              <ReminderTap />
              <ShortcutTap />
              <PhotoLeftBehind />
            </PremiumProvider>
          </LedgerProvider>
        </SQLiteProvider>
      </KeyboardProvider>
    </ThemeProvider>
  );
}
