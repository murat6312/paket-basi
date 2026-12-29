import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Alert } from '@/device/alert';
import { pickText } from '@/device/files';
import { exportBackup, isLocked, openBackup } from '@/features/backup';
import { BACKUP_SETTING, lastBackup } from '@/features/backup-date';
import { MIN_PASSWORD } from '@/features/backup-lock';
import { restoreAll, setSetting } from '@/features/ledger/db';
import { useLedger } from '@/features/ledger/LedgerProvider';
import { usePremium } from '@/features/premium/PremiumProvider';
import { askForReminders, readReminder } from '@/features/reminder';
import { REMINDER_OFF } from '@/features/reminder-plan';
import { today } from '@/lib/dates';
import { Body, Button, Card, Label, Notice, PasswordField, Screen, SwitchRow } from '@/ui/kit';
import { notify, notifyFailed } from '@/ui/notify';
import { useColors } from '@/ui/theme';

export default function BackupScreen() {
  const { db, data, now, refresh } = useLedger();
  const { can } = usePremium();
  const c = useColors();
  const [locked, setLocked] = useState(false);
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  /** A locked backup that was picked and waits for its password. */
  const [picked, setPicked] = useState<string | null>(null);
  const [openWith, setOpenWith] = useState('');
  const [busy, setBusy] = useState<'yedek' | 'yukle' | null>(null);

  const run = async (what: 'yedek' | 'yukle', task: () => Promise<void>) => {
    setBusy(what);
    try {
      await task();
    } catch (e) {
      notifyFailed('Olmadı', e);
    } finally {
      setBusy(null);
    }
  };

  const save = () => {
    if (busy) return;
    if (locked && password.length < MIN_PASSWORD) {
      notify('Parola kısa', `En az ${MIN_PASSWORD} karakter yaz.`);
      return;
    }
    if (locked && password !== again) {
      notify('Parolalar aynı değil', 'İki kutuya da aynı parolayı yaz.');
      return;
    }
    run('yedek', async () => {
      await exportBackup(db, locked ? password : null);
      // The share menu does not tell whether it was closed without choosing a place for the file.
      Alert.alert('Yedeği kaydettin mi?', 'Dosyayı Drive’a, bir klasöre ya da kendine gönderdiysen “Kaydettim”e dokun.', [
        { text: 'Kaydetmedim', style: 'cancel' },
        {
          text: 'Kaydettim',
          onPress: () =>
            run('yedek', async () => {
              await setSetting(db, BACKUP_SETTING, today());
              await refresh();
            }),
        },
      ]);
    });
  };

  const restore = async (text: string, key: string) => {
    const backup = await openBackup(text, key);
    const replace = async () => {
      await restoreAll(db, backup);
      await setSetting(db, BACKUP_SETTING, today());
      await refresh();
      setPicked(null);
      setOpenWith('');
      Alert.alert('Yedek geri yüklendi', `${backup.entries.length} kazanç ve ${backup.expenses.length} masraf kaydı geldi.`, [
        {
          text: 'Tamam',
          onPress: () => {
            router.replace('/');
            // The backup may bring a reminder to a phone that has not allowed notifications yet.
            if (readReminder(backup.settings) !== REMINDER_OFF) askForReminders();
          },
        },
      ]);
    };
    if (!data || (data.entries.length === 0 && data.expenses.length === 0)) {
      await replace();
      return;
    }
    Alert.alert(
      'Bu telefondaki kayıtlar silinsin mi?',
      `Defterindeki ${data.entries.length} kazanç ve ${data.expenses.length} masraf kaydı, yedekteki ${backup.entries.length} kazanç ve ${backup.expenses.length} masraf kaydıyla değiştirilecek.`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Değiştir', style: 'destructive', onPress: () => run('yukle', replace) },
      ],
    );
  };

  const unlock = () => {
    if (picked && openWith && !busy) run('yukle', () => restore(picked, openWith));
  };

  const pick = () =>
    run('yukle', async () => {
      const text = await pickText();
      if (text == null) return;
      if (isLocked(text)) setPicked(text);
      else await restore(text, '');
    });

  return (
    <Screen edges={[]}>
      <Card title="Yedek al">
        <Body muted>
          Kayıtların telefonunda durur, biz göremeyiz. Telefon kaybolursa geri getirmenin yolu bu dosyadır: ayda bir yedek al, Drive’a ya da kendine
          gönder.
        </Body>
        {data ? <Body bold>{`Son yedek: ${lastBackup(data.settings, now)?.toLocaleLowerCase('tr-TR') ?? 'henüz yok'}`}</Body> : null}
        {can('yedek') ? (
          <>
            <SwitchRow
              testID="parola-koy"
              label="Parola koy"
              hint="Dosyayı parolayı bilmeyen açamaz."
              value={locked}
              onValueChange={setLocked}
            />
            {locked ? (
              <>
                <PasswordField label="Parola" hint={`En az ${MIN_PASSWORD} karakter`} value={password} onChangeText={setPassword} />
                <PasswordField label="Parola yeniden" value={again} onChangeText={setAgain} returnKeyType="done" onSubmitEditing={save} />
                <Notice>Parolanı bir yere not et. Unutursan bu yedeği kimse açamaz; uygulamada parola sıfırlama yok.</Notice>
              </>
            ) : (
              <Label>Parolasız yedek dosyasını eline geçiren herkes kazanç ve masraflarını okuyabilir.</Label>
            )}
            <Button testID="yedek-al" icon="yedek" title={busy === 'yedek' ? 'Hazırlanıyor…' : 'Yedeği kaydet'} disabled={busy != null} onPress={save} />
          </>
        ) : (
          <Button icon="kilit" title="Yedek alma abonelikle açılır" onPress={() => router.push('/abonelik')} />
        )}
      </Card>

      <Card title="Yedekten geri yükle">
        <Body muted>Daha önce aldığın yedek dosyasını seç. Bu telefondaki kayıtların yerine yedektekiler gelir.</Body>
        {picked ? (
          <>
            <Notice tone="bilgi">Bu yedek parolalı. Yedeği alırken yazdığın parolayı gir.</Notice>
            <PasswordField label="Parola" value={openWith} onChangeText={setOpenWith} autoFocus returnKeyType="done" onSubmitEditing={unlock} />
            <Button
              testID="yedek-ac"
              title={busy === 'yukle' ? 'Açılıyor…' : 'Yedeği aç'}
              disabled={busy != null || !openWith}
              onPress={unlock}
            />
          </>
        ) : null}
        <Button kind="secondary" icon="geriYukle" title={picked ? 'Başka dosya seç' : 'Yedek dosyası seç'} disabled={busy != null} onPress={pick} />
      </Card>
      {busy ? (
        <View style={{ alignItems: 'center' }}>
          <ActivityIndicator color={c.accent} />
        </View>
      ) : null}
    </Screen>
  );
}
