import * as Sharing from 'expo-sharing';
import { type ComponentRef, useRef, useState } from 'react';
import { Alert, Switch, Text, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { byPlatform, summarize } from '@/features/ledger/calc';
import { useLedger } from '@/features/ledger/LedgerProvider';
import { addDays, formatDayShort, today } from '@/lib/dates';
import { formatMinutes, formatTL } from '@/lib/money';
import { Body, Button, Card, Screen } from '@/ui/kit';
import { useColors } from '@/ui/theme';

const ORANGE = '#D9480F';

export default function ShareWeekScreen() {
  const { data } = useLedger();
  const c = useColors();
  const card = useRef<ComponentRef<typeof View>>(null);
  const [hideMoney, setHideMoney] = useState(false);
  if (!data) return <Screen edges={[]}>{null}</Screen>;

  // The last seven days, not the calendar week: on a Monday the calendar week would be empty.
  const range = { start: addDays(today(), -6), end: today() };
  const s = summarize(range, data.entries, data.expenses, data.recurring);
  const best = byPlatform(s, data.entries.filter((e) => e.minutes > 0), range)[0];
  const bestName = best ? data.platforms.find((p) => String(p.id) === best.key)?.name : null;

  const share = async () => {
    try {
      const uri = await captureRef(card, { format: 'png', quality: 1 });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Haftanı paylaş' });
    } catch (e) {
      Alert.alert('Paylaşılamadı', e instanceof Error ? e.message : String(e));
    }
  };

  const big = (label: string, value: string) => (
    <View style={{ marginTop: 10 }}>
      <Text style={{ color: '#FFE3D3', fontSize: 15 }}>{label}</Text>
      <Text style={{ color: '#FFFFFF', fontSize: 30, fontWeight: '800' }}>{value}</Text>
    </View>
  );

  return (
    <Screen edges={[]}>
      {/* Captured as the shared image: fixed colours so it looks the same in dark mode. */}
      <View ref={card} collapsable={false} style={{ backgroundColor: ORANGE, borderRadius: 20, padding: 24, aspectRatio: 1 }}>
        <Text style={{ color: '#FFFFFF', fontSize: 22, fontWeight: '800' }}>Son 7 günüm</Text>
        <Text style={{ color: '#FFE3D3', fontSize: 15 }}>{`${formatDayShort(range.start)} – ${formatDayShort(range.end)}`}</Text>
        {hideMoney ? (
          <>
            {big('Çalıştığım', `${s.workedDays} gün · ${s.minutes ? formatMinutes(s.minutes) : '0 sa'}`)}
            {big('Teslim ettiğim', `${s.packages} paket`)}
          </>
        ) : (
          <>
            {big('Cebime kalan', formatTL(s.net))}
            {big('Saat başı net', s.netPerHour == null ? '–' : formatTL(s.netPerHour))}
            {big('Çalıştığım', `${s.workedDays} gün · ${s.packages} paket`)}
          </>
        )}
        <View style={{ flex: 1 }} />
        {bestName && !hideMoney ? <Text style={{ color: '#FFFFFF', fontSize: 15 }}>{`En kârlı platformum: ${bestName}`}</Text> : null}
        <Text style={{ color: '#FFE3D3', fontSize: 13, marginTop: 6 }}>Kurye Defteri ile hesaplandı · vergi hariç</Text>
      </View>

      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Body>Tutarları gizle</Body>
            <Text style={{ color: c.muted, fontSize: 12 }}>Gruba atarken kazancını göstermek istemezsen yalnız gün, saat ve paket görünür.</Text>
          </View>
          <Switch value={hideMoney} onValueChange={setHideMoney} />
        </View>
      </Card>
      <Button testID="paylas" title="Paylaş" onPress={share} />
    </Screen>
  );
}
