import { useState } from 'react';
import { Text, View } from 'react-native';

import { areaLabels } from '@/features/ledger/areas';
import { byArea, byPlatform, bySlot, byWeekday, type GroupRow, SLOTS, summarize } from '@/features/ledger/calc';
import { useLedger } from '@/features/ledger/LedgerProvider';
import { Locked } from '@/features/premium/Locked';
import { usePremium } from '@/features/premium/PremiumProvider';
import { type Day, today, WEEKDAYS } from '@/lib/dates';
import { formatMinutes, formatTL } from '@/lib/money';
import { Card, Label, Screen, Title } from '@/ui/kit';
import { type Period, PeriodPicker, rangeFor } from '@/ui/PeriodPicker';
import { useColors } from '@/ui/theme';

function Ranking({ title, rows, name, empty }: { title: string; rows: GroupRow[]; name: (key: string) => string; empty?: string }) {
  const c = useColors();
  const best = Math.max(1, ...rows.map((r) => r.netPerHour ?? 0));
  return (
    <Card>
      <Label>{title}</Label>
      {rows.length === 0 ? <Label>{empty ?? 'Bu dönemde saat girilmiş kayıt yok.'}</Label> : null}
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
  const { can } = usePremium();
  const [period, setPeriod] = useState<Period>('ay');
  const [anchor, setAnchor] = useState<Day>(today());
  if (!data) return <Screen>{null}</Screen>;

  if (!can('karsilastirma')) {
    return (
      <Screen>
        <Title sub="Saat başı net kazanca göre, en iyiden en kötüye">Karşılaştır</Title>
        <Locked title="Karşılaştırma abonelikle açılır">
          Hangi platformun, günün, ilçenin ve saatin sana saat başına daha çok bıraktığını masraflar düşülmüş olarak gör.
        </Locked>
      </Screen>
    );
  }

  const range = rangeFor(period, anchor);
  const s = summarize(range, data.entries, data.expenses, data.recurring);
  const withHours = data.entries.filter((e) => e.minutes > 0);
  const platformName = (key: string) => data.platforms.find((p) => String(p.id) === key)?.name ?? 'Platform yok';
  const areas = areaLabels(data.entries);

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
      <Ranking
        title="İlçeye göre"
        rows={byArea(s, withHours, range)}
        name={(key) => areas.get(key) ?? key}
        empty="Bu dönemde ilçe yazılmış kayıt yok. Kazanç yazarken ilçeyi de girersen burada sıralanır."
      />
      <Ranking
        title="Günün saatine göre"
        rows={bySlot(s, withHours, range)}
        name={(key) => SLOTS.find((slot) => slot.key === key)?.label ?? key}
        empty="Bu dönemde başlangıç saati yazılmış kayıt yok. Kazanç yazarken başlangıç saatini de girersen burada sıralanır."
      />
      <Label>
        Masraflar platformlara, günlere, ilçelere ve saatlere çalışılan süreye göre paylaştırılır. Saat girilmeyen kayıtlar bu sıralamaya girmez.
        Günün saatinde bir vardiyanın kazancı süresine eşit yayılır; rakam o saatlerde çalışılan vardiyaların ortalamasıdır.
      </Label>
    </Screen>
  );
}
