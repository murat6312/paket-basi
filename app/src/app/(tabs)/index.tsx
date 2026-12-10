import { router } from 'expo-router';
import { View } from 'react-native';

import { summarize } from '@/features/ledger/calc';
import { useLedger } from '@/features/ledger/LedgerProvider';
import { RecordList } from '@/features/ledger/RecordList';
import { formatDay, today, weekOf } from '@/lib/dates';
import { formatMinutes, formatTL } from '@/lib/money';
import { Big, Body, Button, Card, Label, Line, Screen, Title } from '@/ui/kit';

export default function TodayScreen() {
  const { data } = useLedger();
  if (!data) return <Screen>{null}</Screen>;

  const day = today();
  const todayRange = { start: day, end: day };
  const s = summarize(todayRange, data.entries, data.expenses, data.recurring);
  const week = summarize(weekOf(day), data.entries, data.expenses, data.recurring);

  return (
    <Screen>
      <Title sub={formatDay(day)}>Bugün</Title>

      <Card accent>
        <Label>Bugün cebine kalan (vergi hariç)</Label>
        <Big negative={s.net < 0}>{formatTL(s.net)}</Big>
        <Line left="Kazanç (bahşiş dahil)" right={formatTL(s.income)} />
        <Line left="Masraf (sabitlerin bugünkü payı dahil)" right={formatTL(s.costs)} />
        <Line
          left={`Saat başı net${s.minutes ? ` · ${formatMinutes(s.minutes)}` : ''}`}
          right={s.netPerHour == null ? '–' : formatTL(s.netPerHour, true)}
        />
      </Card>

      <Button testID="foto-ekle" title="Ekran görüntüsü veya fiş ekle" onPress={() => router.push('/tara?kaynak=galeri')} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Button kind="secondary" title="Fiş çek" onPress={() => router.push('/tara?kaynak=kamera')} />
        </View>
        <View style={{ flex: 1 }}>
          <Button kind="secondary" title="Kazanç yaz" onPress={() => router.push('/kayit')} />
        </View>
        <View style={{ flex: 1 }}>
          <Button kind="secondary" title="Masraf yaz" onPress={() => router.push('/masraf')} />
        </View>
      </View>

      <Card>
        <Label>Bu hafta</Label>
        <Line left="Net" right={formatTL(week.net)} strong />
        <Line left="Saat başı net" right={week.netPerHour == null ? '–' : formatTL(week.netPerHour, true)} />
        <Line left="Çalışılan gün" right={`${week.workedDays}`} />
        <Button kind="secondary" title="Haftanı paylaş" onPress={() => router.push('/paylas')} />
      </Card>

      <RecordList data={data} range={todayRange} />
      {data.recurring.length === 0 ? (
        <Card>
          <Body>Bağ-Kur, muhasebeci, sigorta gibi aylık ödemelerini bir kez gir; her güne payı otomatik düşülsün.</Body>
          <Button kind="secondary" title="Aylık sabit masrafları gir" onPress={() => router.push('/sabit')} />
        </Card>
      ) : null}
    </Screen>
  );
}
