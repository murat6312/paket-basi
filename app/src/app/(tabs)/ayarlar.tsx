import Constants from 'expo-constants';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AppState, Linking } from 'react-native';

import { addPlatform, setPlatformActive, setSetting } from '@/features/ledger/db';
import { DAY_END_SETTING, readDayEnd, useLedger } from '@/features/ledger/LedgerProvider';
import { usePremium } from '@/features/premium/PremiumProvider';
import { askForReminders, readReminder, REMINDER_SETTING, remindersAllowed } from '@/features/reminder';
import { REMINDER_OFF, REMINDER_TIMES, reminderLabel } from '@/features/reminder-plan';
import { fold } from '@/features/scan/parse';
import { readTaxSettings, TAX_METHOD_LABELS } from '@/features/tax/tax';
import { formatTL } from '@/lib/money';
import { IconDisc } from '@/ui/icons';
import { Button, Card, Chips, Field, Label, ListRow, Notice, Screen, SwitchRow, Title } from '@/ui/kit';
import { PlatformDisc } from '@/ui/PlatformDisc';
import { notify, notifyFailed } from '@/ui/notify';

const PLATFORM_NAME_MAX = 24;
const DAY_ENDS = [0, 2, 4, 6];

export default function SettingsScreen() {
  const { db, data, refresh } = useLedger();
  const { paywall, entitlement } = usePremium();
  const [newPlatform, setNewPlatform] = useState('');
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

  return (
    <Screen>
      <Title>Ayarlar</Title>

      <Card>
        <ListRow
          start={<IconDisc name="sabit" />}
          title="Aylık ödemeler"
          sub="Bağ-Kur, muhasebeci, sigorta"
          value={monthlyTotal ? formatTL(monthlyTotal) : 'Gir'}
          onPress={() => router.push('/sabit')}
        />
        <ListRow
          start={<IconDisc name="vergi" />}
          title="Vergi tahmini"
          sub="Vergilendirme usulün"
          value={TAX_METHOD_LABELS[readTaxSettings(data.settings).method]}
          onPress={() => router.push('/vergi')}
        />
        <ListRow start={<IconDisc name="yedek" />} title="Yedek" sub="Yedek al ya da geri yükle" onPress={() => router.push('/yedek')} />
        {paywall || __DEV__ ? (
          <ListRow
            start={<IconDisc name="yildiz" />}
            title="Abonelik"
            sub="Ücretsiz sürüm ve abonelik farkı"
            value={!paywall ? 'Satışta değil' : entitlement.active ? (entitlement.trial ? 'Deneme' : 'Etkin') : 'Ücretsiz'}
            onPress={() => router.push('/abonelik')}
          />
        ) : null}
      </Card>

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
        <Label>Kazanç girdiğin gün gelmez. Üç gün üst üste gelip uygulama açılmazsa susar, açınca yeniden başlar.</Label>
      </Card>

      <Card title="Günüm kaçta biter?">
        <Chips
          options={DAY_ENDS.map((h) => ({ value: h, label: `${String(h).padStart(2, '0')}:00` }))}
          value={readDayEnd(data.settings)}
          onChange={(h) => run(() => setSetting(db, DAY_END_SETTING, String(h)))}
        />
        <Label>Bu saatten önce girdiğin kayıt bir önceki güne yazılır. Görüntünün üstünde tarih yazıyorsa o geçerlidir.</Label>
      </Card>

      <Card title="Platformların">
        {data.platforms.map((p) => (
          <SwitchRow
            key={p.id}
            start={<PlatformDisc platform={p} size={32} />}
            label={p.name}
            value={p.active}
            onValueChange={(on) => run(() => setPlatformActive(db, p.id, on))}
          />
        ))}
        <Field label="Yeni platform" value={newPlatform} onChangeText={setNewPlatform} placeholder="Ad" maxLength={PLATFORM_NAME_MAX} />
        <Button
          kind="secondary"
          title="Ekle"
          disabled={!newPlatform.trim()}
          onPress={() => {
            const name = newPlatform.replace(/\s+/g, ' ').trim().slice(0, PLATFORM_NAME_MAX);
            const same = data.platforms.find((p) => fold(p.name) === fold(name));
            if (same) {
              notify('Bu platform zaten var', same.active ? `“${same.name}” listede.` : `“${same.name}” listede ama kapalı; anahtarından açabilirsin.`);
              return;
            }
            run(async () => {
              await addPlatform(db, name);
              setNewPlatform('');
            });
          }}
        />
      </Card>

      <Card>
        <ListRow start={<IconDisc name="bilgi" />} title="Tanıtımı yeniden göster" onPress={() => router.push('/tanitim')} />
        <ListRow
          start={<IconDisc name="gizlilik" />}
          title="Gizlilik"
          onPress={() =>
            notify(
              'Gizlilik',
              'Hesap açmazsın. Kazançların, masrafların ve fotoğraflardan okunan yazılar yalnız bu telefonda durur; uygulama bunları hiçbir sunucuya göndermez. Yedek dosyasını nereye kaydedeceğini sen seçersin.',
            )
          }
        />
      </Card>

      <Label>{`Hesaplar vergi hariçtir. Uygulama vergi danışmanlığı vermez.\nKurye Defteri ${Constants.expoConfig?.version ?? ''}`}</Label>
    </Screen>
  );
}
