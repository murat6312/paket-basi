import { useEffect, useState } from 'react';
import { Alert, Text, View } from 'react-native';

import { type Entitlement, PLAN_ROWS } from '@/features/premium/plan';
import { usePremium } from '@/features/premium/PremiumProvider';
import { getStore, type Offer } from '@/features/premium/store';
import { formatDay } from '@/lib/dates';
import { Body, Button, Card, Label, Screen } from '@/ui/kit';
import { useColors } from '@/ui/theme';

const PERIOD_LABELS: Record<Offer['period'], string> = { ay: 'Aylık', yil: 'Yıllık' };

export default function SubscriptionScreen() {
  const { paywall, entitlement, setEntitlement } = usePremium();
  const c = useColors();
  const [offers, setOffers] = useState<Offer[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    getStore()
      ?.offers()
      .then((list) => alive && setOffers(list))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const run = async (task: () => Promise<Entitlement>, failed: string) => {
    setBusy(true);
    try {
      setEntitlement(await task());
    } catch (e) {
      Alert.alert(failed, e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const store = getStore();
  const cell = { width: 84, textAlign: 'right' as const, color: c.text, fontSize: 13 };

  return (
    <Screen edges={[]}>
      <Card accent>
        <Body bold>Platform brüt kazancı gösterir; Kurye Defteri cebine kalanı.</Body>
        <Body>
          Günlük kayıt ve masraf her zaman ücretsiz. Abonelik; tüm geçmişi, hangi platformun, günün, ilçenin ve saatin daha çok kazandırdığını,
          vergi tahminini ve yedeği açar.
        </Body>
      </Card>

      <Card>
        <View style={{ flexDirection: 'row', paddingBottom: 4 }}>
          <View style={{ flex: 1 }} />
          <Text style={[cell, { color: c.muted }]}>Ücretsiz</Text>
          <Text style={[cell, { color: c.muted }]}>Abonelik</Text>
        </View>
        {PLAN_ROWS.map((row) => (
          <View key={row.label} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderTopWidth: 1, borderTopColor: c.line }}>
            <Text style={{ flex: 1, color: c.text, fontSize: 14 }}>{row.label}</Text>
            <Text style={cell}>{row.free}</Text>
            <Text style={[cell, { fontWeight: '600' }]}>{row.paid}</Text>
          </View>
        ))}
      </Card>

      {entitlement.active ? (
        <Card>
          <Body bold>{entitlement.trial ? 'Deneme süren sürüyor.' : 'Aboneliğin etkin.'}</Body>
          {entitlement.until ? <Label>{`${formatDay(entitlement.until)} tarihinde yenilenir ya da biter.`}</Label> : null}
        </Card>
      ) : store && offers.length > 0 ? (
        <>
          {offers.map((offer) => (
            <Button
              key={offer.id}
              title={`${PERIOD_LABELS[offer.period]} · ${offer.priceText}${offer.trialDays > 0 ? ` · ilk ${offer.trialDays} gün ücretsiz` : ''}`}
              disabled={busy}
              onPress={() => run(() => store.purchase(offer.id), 'Satın alma tamamlanmadı')}
            />
          ))}
          <Label>Abonelik dönem sonunda kendiliğinden yenilenir. Mağaza hesabından istediğin zaman iptal edebilirsin.</Label>
        </>
      ) : (
        <Card>
          <Body>
            {paywall
              ? 'Satın alma şu an açılamadı. İnternet bağlantını kontrol edip tekrar dene.'
              : 'Abonelik henüz satışta değil. Şu an bütün özellikler herkese açık.'}
          </Body>
        </Card>
      )}

      {store && !entitlement.active ? (
        <Button kind="secondary" title="Satın alımı geri yükle" disabled={busy} onPress={() => run(() => store.restore(), 'Geri yüklenemedi')} />
      ) : null}
    </Screen>
  );
}
