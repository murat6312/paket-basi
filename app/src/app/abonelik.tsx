import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { type Entitlement, PLAN_ROWS } from '@/features/premium/plan';
import { usePremium } from '@/features/premium/PremiumProvider';
import { getStore, type Offer } from '@/features/premium/store';
import { formatDay } from '@/lib/dates';
import { Body, Button, Card, Label, Screen, Txt } from '@/ui/kit';
import { APP_NAME } from '@/config';
import { notifyFailed } from '@/ui/notify';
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
      notifyFailed(failed, e);
    } finally {
      setBusy(false);
    }
  };

  const store = getStore();
  const cell = { width: 84, textAlign: 'right' as const };

  return (
    <Screen edges={[]}>
      <Card title={`Platform brütü gösterir, ${APP_NAME} cebine kalanı`} style={{ borderColor: c.accent, borderWidth: 1.5 }}>
        <Body muted>
          Günlük kayıt ve masraf her zaman ücretsiz. Abonelik; tüm geçmişi, hangi platformun, günün, ilçenin ve saatin daha çok kazandırdığını,
          vergi tahminini ve yedeği açar.
        </Body>
      </Card>

      <Card>
        <View style={{ flexDirection: 'row', paddingBottom: 4 }}>
          <View style={{ flex: 1 }} />
          <Txt size={13} color="muted" style={cell}>
            Ücretsiz
          </Txt>
          <Txt size={13} color="muted" style={cell}>
            Abonelik
          </Txt>
        </View>
        {PLAN_ROWS.map((row) => (
          <View key={row.label} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderTopWidth: 1, borderTopColor: c.line }}>
            <Txt size={14} style={{ flex: 1 }}>
              {row.label}
            </Txt>
            <Txt size={13} style={cell}>
              {row.free}
            </Txt>
            <Txt size={13} w="700" style={cell}>
              {row.paid}
            </Txt>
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
