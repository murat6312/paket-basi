import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';

import { addPlatform, setPlatformActive, setSetting } from '@/features/ledger/db';
import { DAY_END_SETTING, readDayEnd, useLedger } from '@/features/ledger/LedgerProvider';
import { usePremium } from '@/features/premium/PremiumProvider';
import { REMINDER_TIMES, setDailyReminder } from '@/features/reminder';
import { fold } from '@/features/scan/parse';
import { readTaxSettings, TAX_METHOD_LABELS } from '@/features/tax/tax';
import { formatTL } from '@/lib/money';
import { IconDisc } from '@/ui/icons';
import { Button, Card, Chips, Field, Label, ListRow, Screen, SwitchRow, Title } from '@/ui/kit';
import { PlatformDisc } from '@/ui/PlatformDisc';
import { notify } from '@/ui/notify';

const PLATFORM_NAME_MAX = 24;
const DAY_ENDS = [0, 2, 4, 6];

export default function SettingsScreen() {
  const { db, data, refresh } = useLedger();
  const { paywall, entitlement } = usePremium();
  const [newPlatform, setNewPlatform] = useState('');
  if (!data) return <Screen>{null}</Screen>;

  const reminder = data.settings.hatirlatma ?? 'kapali';
  const monthlyTotal = data.recurring.filter((r) => r.endMonth == null).reduce((s, r) => s + r.amount, 0);

  const chooseReminder = async (value: string) => {
    if (!(await setDailyReminder(value))) {
      notify('Bildirim izni yok', 'Hatırlatma için telefon ayarlarından bildirim iznini aç.');
      return;
    }
    await setSetting(db, 'hatirlatma', value);
    await refresh();
  };

  const run = async (task: () => Promise<unknown>) => {
    try {
      await task();
      await refresh();
    } catch (e) {
      notify('Olmadı', e instanceof Error ? e.message : String(e));
    }
  };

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
          options={[{ value: 'kapali', label: 'Kapalı' }, ...REMINDER_TIMES.map((t) => ({ value: t, label: t }))]}
          value={reminder}
          onChange={chooseReminder}
        />
        <Label>Bildirime dokununca galeri açılır; günün ekran görüntülerini seçmen yeter.</Label>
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
