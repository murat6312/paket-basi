import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { shown, summarize } from '@/features/ledger/calc';
import { useLedger } from '@/features/ledger/LedgerProvider';
import { MissingHours } from '@/features/ledger/MissingHours';
import { RecordList } from '@/features/ledger/RecordList';
import { needsIntro } from '@/features/intro';
import { addDays, type Day, formatDay, WEEKDAYS, weekdayIndex } from '@/lib/dates';
import { formatMinutes, formatTL } from '@/lib/money';
import { DayBars } from '@/ui/DayBars';
import { ActionTile, Body, Button, Card, Label, Receipt, ReceiptDivider, Screen, Stat, Title, Txt } from '@/ui/kit';

export default function TodayScreen() {
  const { data, now } = useLedger();
  // Null is today, so the screen moves on with the day; another day is picked from the bars.
  const [picked, setPicked] = useState<Day | null>(null);
  if (!data) return <Screen>{null}</Screen>;
  if (needsIntro(data)) return <Redirect href="/tanitim" />;

  const day = picked ?? now;
  const of = (start: Day, end: Day) => summarize({ start, end }, data.entries, data.expenses, data.recurring, now);
  const s = of(day, day);
  const r = shown(s);
  const recorded = s.income > 0 || s.variableCosts > 0;
  const lastWeek = { start: addDays(now, -6), end: now };
  const week = of(lastWeek.start, lastWeek.end);
  const days = Array.from({ length: 7 }, (_, i) => addDays(now, i - 6)).map((d) => ({ day: d, net: of(d, d).net }));
  const name = day === now ? 'Bugün' : day === addDays(now, -1) ? 'Dün' : WEEKDAYS[weekdayIndex(day)];

  return (
    <Screen>
      <Title sub={day === now || day === addDays(now, -1) ? `${formatDay(day)}, ${WEEKDAYS[weekdayIndex(day)]}` : formatDay(day)}>{name}</Title>

      <Receipt>
        <Txt color="heroMuted" w="600">
          {day === now ? 'Bugün cebine kalan' : 'O gün cebine kalan'}
        </Txt>
        <Txt testID="gun-net" size={44} w="800" color="heroText" numberOfLines={1} adjustsFontSizeToFit>
          {recorded ? formatTL(r.net) : 'Kayıt yok'}
        </Txt>
        {recorded ? <Txt size={14} color="heroMuted">{`Kazanç ${formatTL(r.income)} · Masraf ${formatTL(r.costs)}`}</Txt> : null}
        {s.fixedCosts > 0 ? (
          <Txt size={13} color="heroMuted">
            {recorded ? `Masrafın ${formatTL(s.fixedCosts)}’si aylık ödemelerinin payı` : `Aylık ödemelerinin o güne düşen payı ${formatTL(s.fixedCosts)}`}
          </Txt>
        ) : null}
        <ReceiptDivider />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Stat onHero label="Saat başı net" value={s.netPerHour == null ? '–' : formatTL(s.netPerHour)} />
          <Stat onHero label="Süre" value={s.minutes ? formatMinutes(s.minutes) : '–'} />
          <Stat onHero label="Paket" value={s.packages ? String(s.packages) : '–'} />
        </View>
      </Receipt>

      <Button testID="foto-ekle" kind="dark" icon="foto" title="Ekran görüntüsü veya fiş ekle" onPress={() => router.push('/tara?kaynak=galeri')} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <ActionTile icon="kamera" title="Fiş çek" onPress={() => router.push('/tara?kaynak=kamera')} />
        <ActionTile icon="kazanc" title="Kazanç yaz" onPress={() => router.push({ pathname: '/kayit', params: { gun: day } })} />
        <ActionTile icon="masraf" title="Masraf yaz" onPress={() => router.push({ pathname: '/masraf', params: { gun: day } })} />
      </View>

      <Card title="Son 7 gün">
        <View style={{ flexDirection: 'row', gap: 12, paddingBottom: 10 }}>
          <Stat label="Net" value={formatTL(shown(week).net)} />
          <Stat label="Saat başı net" value={week.netPerHour == null ? '–' : formatTL(week.netPerHour)} />
          <Stat label="Çalışılan gün" value={String(week.workedDays)} />
        </View>
        <MissingHours summary={week} entries={data.entries} range={lastWeek} />
        <DayBars days={days} selected={day} onSelect={(d) => setPicked(d === now ? null : d)} />
        <Label>Bir güne dokun, o günün hesabını yukarıda gör.</Label>
        <Button kind="secondary" icon="paylas" title="Haftanı paylaş" onPress={() => router.push('/paylas')} />
      </Card>

      <RecordList data={data} range={{ start: day, end: day }} />
      {data.recurring.length === 0 ? (
        <Card title="Aylık ödemelerin">
          <Body muted>Bağ-Kur, muhasebeci, sigorta gibi aylık ödemelerini bir kez gir; her güne payı kendiliğinden düşülsün.</Body>
          <Button kind="secondary" icon="sabit" title="Aylık ödemeleri gir" onPress={() => router.push('/sabit')} />
        </Card>
      ) : null}
      <Label>Rakamlar vergi hariçtir.</Label>
    </Screen>
  );
}
