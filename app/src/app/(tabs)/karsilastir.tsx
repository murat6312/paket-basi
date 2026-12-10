import { useState } from 'react';
import { Text, View } from 'react-native';

import { byPlatform, byWeekday, type GroupRow, summarize } from '@/features/ledger/calc';
import { useLedger } from '@/features/ledger/LedgerProvider';
import { type Day, today, WEEKDAYS } from '@/lib/dates';
import { formatMinutes, formatTL } from '@/lib/money';
import { Card, Label, Screen, Title } from '@/ui/kit';
import { type Period, PeriodPicker, rangeFor } from '@/ui/PeriodPicker';
import { useColors } from '@/ui/theme';

function Ranking({ title, rows, name }: { title: string; rows: GroupRow[]; name: (key: string) => string }) {
  const c = useColors();
  const best = Math.max(1, ...rows.map((r) => r.netPerHour ?? 0));
  return (
    <Card>
      <Label>{title}</Label>
      {rows.length === 0 ? <Label>Bu dönemde saat girilmiş kayıt yok.</Label> : null}
      {rows.map((r) => (
        <View key={r.key} style={{ paddingVertical: 6, gap: 4 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: c.text, fontWeight: '600' }}>{name(r.key)}</Text>
            <Text style={{ color: c.text, fontWeight: '600' }}>{r.netPerHour == null ? '–' : `${formatTL(r.netPerHour)}/sa`}</Text>
          </View>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: c.line }}>
            <View
              style={{ height: 8, borderRadius: 4, backgroundColor: c.accent, width: `${Math.max(0, ((r.netPerHour ?? 0) / best) * 100)}%` }}
            />
          </View>
          <Text style={{ color: c.muted, fontSize: 12 }}>{`${formatMinutes(r.minutes)} · net ${formatTL(r.net)}`}</Text>
        </View>
      ))}
    </Card>
  );
}

export default function CompareScreen() {
  const { data } = useLedger();
  const [period, setPeriod] = useState<Period>('ay');
  const [anchor, setAnchor] = useState<Day>(today());
  if (!data) return <Screen>{null}</Screen>;

  const range = rangeFor(period, anchor);
  const s = summarize(range, data.entries, data.expenses, data.recurring);
  const withHours = data.entries.filter((e) => e.minutes > 0);
  const platformName = (key: string) => data.platforms.find((p) => String(p.id) === key)?.name ?? 'Platform yok';

  return (
    <Screen>
      <Title sub="Saat başı net kazanca göre, en iyiden en kötüye">Karşılaştır</Title>
      <PeriodPicker
        period={period}
        anchor={anchor}
        onChange={(p, a) => {
          setPeriod(p);
          setAnchor(a);
        }}
      />
      <Ranking title="Platforma göre" rows={byPlatform(s, withHours, range)} name={platformName} />
      <Ranking title="Haftanın gününe göre" rows={byWeekday(s, withHours, range)} name={(key) => WEEKDAYS[Number(key)]} />
      <Label>Masraflar platformlara ve günlere çalışılan saate göre paylaştırılır. Saat girilmeyen kayıtlar bu sıralamaya girmez.</Label>
    </Screen>
  );
}
