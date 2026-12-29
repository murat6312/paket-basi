import { router, useFocusEffect } from 'expo-router';
import { type ReactNode, useCallback, useState } from 'react';
import { AppState, Linking, Platform, Share } from 'react-native';

import { Alert } from '@/device/alert';
import { APP_NAME, APP_VERSION, STORE_PAGE } from '@/config';
import { THEME_SETTING, THEMES, readTheme } from '@/features/appearance';
import { lastBackup } from '@/features/backup-date';
import { eraseAll, setSetting } from '@/features/ledger/db';
import { DAY_END_SETTING, readDayEnd, useLedger } from '@/features/ledger/LedgerProvider';
import { deletePutAside } from '@/features/ledger/repair';
import { usePremium } from '@/features/premium/PremiumProvider';
import { forgetErrors, reportProblem } from '@/features/problems';
import { askForReminders, readReminder, REMINDER_SETTING, REMINDERS, remindersAllowed } from '@/features/reminder';
import { REMINDER_OFF, REMINDER_TIMES, reminderLabel } from '@/features/reminder-plan';
import { readTaxSettings, TAX_METHOD_LABELS } from '@/features/tax/tax';
import { formatTL } from '@/lib/money';
import { IconDisc, type IconName } from '@/ui/icons';
import { Button, Card, Chips, Label, ListRow, Notice, Screen, Segmented, Title } from '@/ui/kit';
import { notifyFailed } from '@/ui/notify';
import { WebNote } from '@/ui/WebNote';

const DAY_ENDS = [0, 2, 4, 6];

export default function SettingsScreen() {
  const { db, data, now, refresh } = useLedger();
  const { paywall, entitlement } = usePremium();
  // The permission can be taken back in the phone's settings at any time, so it is looked up whenever this screen shows.
  const [allowed, setAllowed] = useState(true);
  useFocusEffect(
    useCallback(() => {
      const check = () => remindersAllowed().then(setAllowed);
      check();
      const front = AppState.addEventListener('change', (state) => state === 'active' && check());
      return () => front.remove();
    }, []),
  );
  if (!data) return <Screen>{null}</Screen>;

  const store = STORE_PAGE;
  const reminder = readReminder(data.settings);
  const monthlyTotal = data.recurring.filter((r) => r.endMonth == null).reduce((s, r) => s + r.amount, 0);

  const run = async (task: () => Promise<unknown>) => {
    try {
      await task();
      await refresh();
    } catch (e) {
      notifyFailed('Olmadı', e);
    }
  };

  const chooseReminder = (value: string) =>
    run(async () => {
      await setSetting(db, REMINDER_SETTING, value);
      if (value !== REMINDER_OFF) setAllowed(await askForReminders());
    });

  const erase = () =>
    Alert.alert('Bütün kayıtlar silinsin mi?', 'Önce yedek alırsan istediğinde geri yükleyebilirsin.', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Önce yedek al', onPress: () => router.push('/yedek') },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: () =>
          Alert.alert(
            'Bu işlem geri alınamaz',
            `${data.entries.length} kazanç, ${data.expenses.length} masraf kaydın, aylık ödemelerin ve ayarların silinecek. Aldığın yedek dosyaları sende kalır.`,
            [
              { text: 'Vazgeç', style: 'cancel' },
              {
                text: 'Hepsini sil',
                style: 'destructive',
                onPress: () =>
                  run(async () => {
                    await eraseAll(db);
                    deletePutAside();
                    forgetErrors();
                    router.replace('/');
                  }),
              },
            ],
          ),
      },
    ]);

  const row = (icon: IconName, title: string, onPress: () => void, more?: { sub?: string; value?: string }): ReactNode => (
    <ListRow start={<IconDisc name={icon} />} title={title} onPress={onPress} {...more} />
  );

  return (
    <Screen>
      <Title>Ayarlar</Title>
      <WebNote />

      <Card title="Defterin">
        {row('sabit', 'Aylık ödemeler', () => router.push('/sabit'), { sub: 'Bağ-Kur, muhasebeci, sigorta', value: monthlyTotal ? formatTL(monthlyTotal) : 'Gir' })}
        {row('vergi', 'Vergi ve KDV', () => router.push('/vergi'), { sub: 'Vergilendirme usulün', value: TAX_METHOD_LABELS[readTaxSettings(data.settings).method] })}
        {row('motor', 'Platformların', () => router.push('/platformlar'), {
          sub: data.platforms
            .filter((p) => p.active)
            .map((p) => p.name)
            .join(', '),
        })}
        {paywall || __DEV__
          ? row('yildiz', 'Abonelik', () => router.push('/abonelik'), {
              sub: 'Ücretsiz sürüm ve abonelik farkı',
              value: !paywall ? 'Satışta değil' : entitlement.active ? (entitlement.trial ? 'Deneme' : 'Etkin') : 'Ücretsiz',
            })
          : null}
      </Card>

      {REMINDERS ? (
        <Card title="Günlük hatırlatma">
          <Chips
            options={[{ value: REMINDER_OFF, label: 'Kapalı' }, ...REMINDER_TIMES.map((t) => ({ value: t, label: reminderLabel(t) }))]}
            value={allowed ? reminder : REMINDER_OFF}
            onChange={chooseReminder}
          />
          {reminder !== REMINDER_OFF && !allowed ? (
            <>
              <Notice>{`Telefonda bildirim izni kapalı; ${reminder} hatırlatması gelmiyor.`}</Notice>
              <Button kind="secondary" title="Telefon ayarını aç" onPress={() => Linking.openSettings()} />
            </>
          ) : null}
          <Label>Kazanç girdiğin gün gelmez. Üç gün üst üste gelip uygulama açılmazsa susar, açınca yeniden başlar.{Platform.OS === 'android' ? ' Telefon pil için bildirimi bir saate kadar geciktirebilir.' : ''}</Label>
        </Card>
      ) : null}

      <Card title="Günüm kaçta biter?">
        <Chips
          options={DAY_ENDS.map((h) => ({ value: h, label: `${String(h).padStart(2, '0')}:00` }))}
          value={readDayEnd(data.settings)}
          onChange={(h) => run(() => setSetting(db, DAY_END_SETTING, String(h)))}
        />
        <Label>Bu saatten önce girdiğin kayıt bir önceki güne yazılır. Görüntünün üstünde tarih yazıyorsa o geçerlidir.</Label>
      </Card>

      <Card title="Görünüm">
        <Segmented options={THEMES} value={readTheme(data.settings)} onChange={(theme) => run(() => setSetting(db, THEME_SETTING, theme))} />
      </Card>

      <Card title="Kayıtların">
        {row('yedek', 'Yedek', () => router.push('/yedek'), { sub: 'Yedek al ya da geri yükle', value: lastBackup(data.settings, now) ?? 'Henüz yok' })}
        {row('sil', 'Bütün kayıtları sil', erase)}
      </Card>

      <Card title="Uygulama">
        {row('bilgi', 'Tanıtımı yeniden göster', () => router.push('/tanitim'))}
        {row('sorun', 'Sorun bildir', () => run(reportProblem), { sub: 'Uygulama ve telefon sürümü hazır yazılır' })}
        {store ? row('yildiz', 'Uygulamayı puanla', () => Linking.openURL(store.review).catch(() => Linking.openURL(store.link))) : null}
        {store ? row('arkadas', 'Arkadaşına öner', () => Share.share({ message: `${APP_NAME}: motokuryenin cebine kalanı gösteren defter. ${store.link}` })) : null}
        {row('gizlilik', 'Gizlilik politikası', () => router.push('/metin?ad=gizlilik'))}
        {row('belge', 'Kullanım koşulları', () => router.push('/metin?ad=kosullar'))}
        {row('kod', 'Açık kaynak lisansları', () => router.push('/lisanslar'))}
      </Card>

      <Label>
        {`${APP_NAME} uygulaması hiçbir kurye ya da sipariş platformuna bağlı değildir. Vergi rakamları tahmindir; uygulama vergi danışmanlığı vermez.\nSürüm ${APP_VERSION}`}
      </Label>
    </Screen>
  );
}
