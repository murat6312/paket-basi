import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Alert } from '@/device/alert';
import { pickText } from '@/device/files';
import { isLocked, openBackup } from '@/features/backup';
import type { LedgerData } from '@/features/ledger/db';
import { DELETES_OLD, OLD_LEDGER, openElsewhere, startAgain, startNewLedger, WHY_NOT_OPENED } from '@/features/ledger/repair';
import { noteError, reportProblem } from '@/features/problems';
import { explain } from '@/lib/problem';

import { Icon } from './icons';
import { Body, Button, PasswordField, Txt } from './kit';
import { notify } from './notify';
import { useColors } from './theme';

/** Stands in for the whole app when a screen breaks or the ledger cannot be opened. */
export function ErrorScreen({ error, retry }: { error: Error; retry: () => Promise<void> }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  /** A locked backup that waits for its password. */
  const [picked, setPicked] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  useEffect(() => {
    noteError(error);
    SplashScreen.hide();
  }, [error]);

  const again = startAgain ?? retry;
  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    try {
      await task();
    } catch (e) {
      noteError(e);
      notify('Olmadı', explain(e, 'Beklenmeyen bir sorun çıktı. Yeniden dene; olmazsa “Sorun bildir” ile yaz.'));
    } finally {
      setBusy(false);
    }
  };

  const startNew = (backup: LedgerData | null, message: string) =>
    Alert.alert(backup ? 'Yedek geri yüklensin mi?' : 'Boş defterle başlansın mı?', `${message} ${OLD_LEDGER}`.trim(), [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: backup ? 'Geri yükle' : DELETES_OLD ? 'Sil ve boş başla' : 'Boş başla',
        style: DELETES_OLD ? 'destructive' : 'default',
        onPress: () =>
          run(async () => {
            await startNewLedger(backup);
            await again();
          }),
      },
    ]);
  const open = async (text: string, key: string) => {
    const backup = await openBackup(text, key);
    startNew(backup, `Yedekte ${backup.entries.length} kazanç ve ${backup.expenses.length} masraf kaydı var.`);
  };
  const pick = async () => {
    const text = await pickText();
    if (text == null) return;
    if (isLocked(text)) setPicked(text);
    else await open(text, '');
  };

  const elsewhere = openElsewhere();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.bg }}
      contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', gap: 14, padding: 24, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24, maxWidth: 600, width: '100%', alignSelf: 'center' }}
      keyboardShouldPersistTaps="handled"
    >
      {/* The app's own one is gone together with the app. */}
      <StatusBar style="auto" />
      <View style={{ alignItems: 'center', gap: 12, paddingBottom: 8 }}>
        <Icon name="uyari" size={48} color={c.accent} />
        <Txt size={26} w="800" style={{ textAlign: 'center' }}>
          {elsewhere ? 'Defterin başka bir sekmede açık' : 'Bir şey ters gitti'}
        </Txt>
      </View>
      {elsewhere ? (
        <Body>Öbür sekmeyi kapat, sonra tekrar dene. Kayıtların yerinde duruyor.</Body>
      ) : (
        <>
          <Body>Kayıtların silinmedi. Önce tekrar dene, olmazsa uygulamayı kapatıp yeniden aç. Bu ekran yine çıkarsa sorunu bildir ya da son yedeğini geri yükle.</Body>
          {WHY_NOT_OPENED ? <Body>{WHY_NOT_OPENED}</Body> : null}
        </>
      )}
      <Button testID="tekrar-dene" title="Tekrar dene" disabled={busy} onPress={() => run(again)} />
      {elsewhere ? null : (
        <>
          <Button kind="secondary" title="Sorun bildir" disabled={busy} onPress={() => run(reportProblem)} />
          <Button kind="secondary" title="Yedekten geri yükle" disabled={busy} onPress={() => run(pick)} />
          {picked ? (
            <>
              <PasswordField label="Yedeğin parolası" value={password} onChangeText={setPassword} autoFocus />
              <Button title="Yedeği aç" disabled={busy || !password} onPress={() => run(() => open(picked, password))} />
            </>
          ) : null}
          <Button kind="secondary" title="Yedeğim yok, boş defterle başla" disabled={busy} onPress={() => startNew(null, DELETES_OLD ? '' : 'Kayıtların bu defterde görünmez.')} />
        </>
      )}
    </ScrollView>
  );
}
