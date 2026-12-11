import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Switch, Text, View } from 'react-native';

import { exportBackup, importBackup } from '@/features/backup';
import { addPlatform, setPlatformActive, setSetting } from '@/features/ledger/db';
import { useLedger } from '@/features/ledger/LedgerProvider';
import { usePremium } from '@/features/premium/PremiumProvider';
import { setDailyReminder } from '@/features/reminder';
import { fold } from '@/features/scan/parse';
import { readTaxSettings, TAX_METHOD_LABELS } from '@/features/tax/tax';
import { formatTL } from '@/lib/money';
import { Button, Card, Chips, Field, Label, Line, Screen, Title } from '@/ui/kit';
import { useColors } from '@/ui/theme';

const REMINDER_TIMES = ['20:00', '21:00', '22:00', '23:00'];
const PLATFORM_NAME_MAX = 24;

export default function SettingsScreen() {
  const { db, data, refresh } = useLedger();
  const { paywall, entitlement, can } = usePremium();
  const c = useColors();
  const [newPlatform, setNewPlatform] = useState('');
  if (!data) return <Screen>{null}</Screen>;

  const reminder = data.settings.hatirlatma ?? 'kapali';
  const monthlyTotal = data.recurring.filter((r) => r.endMonth == null).reduce((s, r) => s + r.amount, 0);

  const chooseReminder = async (value: string) => {
    const [h, m] = value.split(':').map(Number);
    const ok = await setDailyReminder(value === 'kapali' ? null : { hour: h, minute: m });
    if (!ok) {
      Alert.alert('Bildirim izni yok', 'Hatırlatma için telefon ayarlarından bildirim iznini aç.');
      return;
    }
    await setSetting(db, 'hatirlatma', value);
    await refresh();
  };

  const run = async (task: () => Promise<unknown>, done?: string) => {
    try {
      await task();
      await refresh();
      if (done) Alert.alert(done);
    } catch (e) {
      Alert.alert('Olmadı', e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Screen>
      <Title>Ayarlar</Title>

      <Card>
        <Label>Aylık sabit masraflar</Label>
        <Line left="Her ay düşülen toplam" right={formatTL(monthlyTotal)} onPress={() => router.push('/sabit')} />
        <Button kind="secondary" title="Düzenle" onPress={() => router.push('/sabit')} />
      </Card>

      <Card>
        <Label>Vergi tahmini</Label>
        <Line left="Vergilendirme usulü" right={TAX_METHOD_LABELS[readTaxSettings(data.settings).method]} onPress={() => router.push('/vergi')} />
      </Card>

      <Card>
        <Label>Günlük hatırlatma</Label>
        <Chips
          options={[{ value: 'kapali', label: 'Kapalı' }, ...REMINDER_TIMES.map((t) => ({ value: t, label: t }))]}
          value={reminder}
          onChange={chooseReminder}
        />
        <Text style={{ color: c.muted, fontSize: 12 }}>Bildirime dokununca galeri açılır; günün ekran görüntülerini seçmen yeter.</Text>
      </Card>

      <Card>
        <Label>Platformlar</Label>
        {data.platforms.map((p) => (
          <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 }}>
            <Text numberOfLines={1} style={{ color: c.text, fontSize: 15, flex: 1, paddingRight: 12 }}>
              {p.name}
            </Text>
            <Switch value={p.active} onValueChange={(on) => run(() => setPlatformActive(db, p.id, on))} />
          </View>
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
              Alert.alert('Bu platform zaten var', same.active ? `“${same.name}” listede.` : `“${same.name}” listede ama kapalı; anahtarından açabilirsin.`);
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
        <Label>Yedek</Label>
        <Text style={{ color: c.muted, fontSize: 12 }}>
          Kayıtların yalnız bu telefonda durur. Telefon değiştirmeden önce yedeği Drive’a ya da kendine gönder.
        </Text>
        <Button
          kind="secondary"
          title={can('yedek') ? 'Yedeği dışa aktar' : 'Yedeği dışa aktar (abonelikle)'}
          onPress={() => (can('yedek') ? run(() => exportBackup(db)) : router.push('/abonelik'))}
        />
        <Button
          kind="secondary"
          title="Yedekten geri yükle"
          onPress={() =>
            Alert.alert('Geri yükle', 'Bu telefondaki tüm kayıtlar yedektekilerle değiştirilecek.', [
              { text: 'Vazgeç', style: 'cancel' },
              { text: 'Devam', onPress: () => run(() => importBackup(db), 'Yedek geri yüklendi.') },
            ])
          }
        />
      </Card>

      {paywall || __DEV__ ? (
        <Card>
          <Label>Abonelik</Label>
          <Line
            left="Durum"
            right={!paywall ? 'Satışta değil, her şey açık' : entitlement.active ? (entitlement.trial ? 'Deneme' : 'Etkin') : 'Ücretsiz sürüm'}
            onPress={() => router.push('/abonelik')}
          />
          <Button kind="secondary" title="Ücretsiz ve abonelik farkını gör" onPress={() => router.push('/abonelik')} />
        </Card>
      ) : null}

      <Card>
        <Label>Gizlilik</Label>
        <Text style={{ color: c.muted, fontSize: 12 }}>
          Hesap açmazsın. Kazançların, masrafların ve fotoğraflardan okunan yazılar yalnız bu telefonda durur; uygulama bunları hiçbir sunucuya
          göndermez. Yedek dosyasını nereye kaydedeceğini sen seçersin.
        </Text>
      </Card>

      <Label>Hesaplar vergi hariçtir. Uygulama vergi danışmanlığı vermez.</Label>
    </Screen>
  );
}
