import { useState } from 'react';
import { View } from 'react-native';

import { areaLabels } from '@/features/ledger/areas';
import { byArea, byPlatform, bySlot, byWeekday, type GroupRow, SLOTS, summaryOf } from '@/features/ledger/calc';
import { useLedger } from '@/features/ledger/LedgerProvider';
import { MissingHours } from '@/features/ledger/MissingHours';
import { Locked } from '@/features/premium/Locked';
import { usePremium } from '@/features/premium/PremiumProvider';
import { type Day, inRange, WEEKDAYS } from '@/lib/dates';
import { formatMinutes, formatTL } from '@/lib/money';
import { Icon } from '@/ui/icons';
import { Body, Card, Label, Screen, Title, Txt, useLargeText } from '@/ui/kit';
import { type Period, PeriodPicker, rangeFor } from '@/ui/PeriodPicker';
import { useColors } from '@/ui/theme';

function Ranking({ title, rows, name, empty }: { title: string; rows: GroupRow[]; name: (key: string) => string; empty?: string }) {
  const c = useColors();
  const best = Math.max(1, ...rows.map((r) => r.netPerHour ?? 0));
  return (
    <Card title={title}>
      {rows.length === 0 ? <Label>{empty ?? 'Bu dönemde saat girilmiş kayıt yok.'}</Label> : null}
      {rows.map((r, i) => (
        <View key={r.key} style={{ paddingVertical: 7, gap: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
            {/* A long district name wraps; the figure on the right always stays visible. */}
            <Txt w="700" style={{ flex: 1, flexShrink: 1 }}>
              {name(r.key)}
            </Txt>
            <Txt w="800" style={{ flexShrink: 0 }}>
              {r.netPerHour == null ? '–' : `${formatTL(r.netPerHour)}/sa`}
            </Txt>
          </View>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: c.line }}>
            <View
              style={{
                height: 8,
                borderRadius: 4,
                backgroundColor: i === 0 ? c.accent : c.barRest,
                width: `${Math.max(0, ((r.netPerHour ?? 0) / best) * 100)}%`,
              }}
            />
          </View>
          <Txt size={13} color="muted">
            {r.minutes > 0 ? `${formatMinutes(r.minutes)} · net ${formatTL(r.net)}` : `saat girilmemiş · kazanç ${formatTL(r.income)}`}
          </Txt>
        </View>
      ))}
    </Card>
  );
}

/** The top of each ranking that has something to compare, in one place. */
function Best({ rows }: { rows: { what: string; ranking: GroupRow[]; name: (key: string) => string }[] }) {
  const c = useColors();
  const large = useLargeText();
  const found = rows.filter(({ ranking }) => ranking.length > 1 && (ranking[0].netPerHour ?? 0) > 0);
  if (found.length === 0) return null;
  return (
    <Card title="Sana en çok bırakan" style={{ borderColor: c.accent, borderWidth: 1.5 }}>
      {found.map(({ what, ranking, name }) => (
        <View key={what} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 }}>
          <Icon name="kupa" size={20} color={c.accent} />
          <View style={{ flex: 1, flexDirection: large ? 'column' : 'row', gap: large ? 0 : 10 }}>
            <Txt color="muted" style={large ? undefined : { width: 76 }}>
              {what}
            </Txt>
            <Txt w="700" style={large ? undefined : { flex: 1 }}>
              {name(ranking[0].key)}
            </Txt>
          </View>
          <Txt w="800">{`${formatTL(ranking[0].netPerHour ?? 0)}/sa`}</Txt>
        </View>
      ))}
    </Card>
  );
}

export default function CompareScreen() {
  const { data, now } = useLedger();
  const { can } = usePremium();
  const [period, setPeriod] = useState<Period>('ay');
  // Null is the period of today, so it moves on with the day.
  const [picked, setPicked] = useState<Day | null>(null);
  if (!data) return <Screen>{null}</Screen>;
  const anchor = picked ?? now;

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
  const s = summaryOf(data, range, now);
  const withHours = data.entries.filter((e) => e.minutes > 0);
  const platformName = (key: string) => data.platforms.find((p) => String(p.id) === key)?.name ?? 'Platform yok';
  const areas = areaLabels(data.entries);
  const platforms = byPlatform(s, withHours, range);
  const weekdays = byWeekday(s, withHours, range);
  const districts = byArea(s, data.entries, range);
  const slots = bySlot(s, withHours, range);
  const weekdayName = (key: string) => WEEKDAYS[Number(key)];
  const areaName = (key: string) => areas.get(key) ?? key;
  const slotName = (key: string) => SLOTS.find((slot) => slot.key === key)?.label ?? key;

  return (
    <Screen>
      <Title sub="Saat başı net kazanca göre, en iyiden en kötüye">Karşılaştır</Title>
      <PeriodPicker
        period={period}
        anchor={anchor}
        now={now}
        onChange={(p, a) => {
          setPeriod(p);
          setPicked(inRange(now, rangeFor(p, a)) ? null : a);
        }}
      />
      {withHours.length === 0 ? (
        <Card title="Henüz karşılaştıracak kayıt yok">
          <Body muted>
            Kazançlarını saatiyle birlikte ekledikçe hangi platformun, günün, ilçenin ve saatin sana daha çok bıraktığını burada göreceksin.
          </Body>
        </Card>
      ) : null}
      <MissingHours summary={s} entries={data.entries} range={range} />
      <Best
        rows={[
          { what: 'Platform', ranking: platforms, name: platformName },
          { what: 'Gün', ranking: weekdays, name: weekdayName },
          { what: 'İlçe', ranking: districts, name: areaName },
          { what: 'Saat', ranking: slots, name: slotName },
        ]}
      />
      <Ranking title="Platforma göre" rows={platforms} name={platformName} />
      <Ranking title="Haftanın gününe göre" rows={weekdays} name={weekdayName} />
      <Ranking
        title="İlçeye göre"
        rows={districts}
        name={areaName}
        empty="Bu dönemde ilçe yazılmış kayıt yok. Kazanç yazarken ilçeyi de girersen burada sıralanır."
      />
      <Ranking
        title="Günün saatine göre"
        rows={slots}
        name={slotName}
        empty="Bu dönemde hem başlangıç saati hem çalışılan saat yazılmış kayıt yok. Kazanç yazarken ikisini de girersen burada sıralanır."
      />
      <Label>
        Masraflar platformlara, günlere, ilçelere ve saatlere çalışılan süreye göre paylaştırılır. Saat girilmeyen kayıtlar, kendi masraf paylarıyla birlikte saat başı sıralamanın dışında kalır; ilçede “saat girilmemiş” diye ayrıca gösterilir.
        Günün saatinde bir vardiyanın kazancı süresine eşit yayılır; rakam o saatlerde çalışılan vardiyaların ortalamasıdır.
      </Label>
    </Screen>
  );
}
