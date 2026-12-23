import { router } from 'expo-router';
import { Fragment } from 'react';

import { formatDayName, inRange, type Range } from '@/lib/dates';
import { formatMinutes, formatTL } from '@/lib/money';
import { IconDisc } from '@/ui/icons';
import { Card, Label, ListRow, Txt } from '@/ui/kit';
import { PlatformDisc } from '@/ui/PlatformDisc';

import type { LedgerData } from './db';
import { costName } from './types';

/** Income and expense rows in a range, newest first; tapping a row opens it for editing. */
export function RecordList({ data, range, showDay, limit = 60 }: { data: LedgerData; range: Range; showDay?: boolean; limit?: number }) {
  const rows = [
    ...data.entries
      .filter((e) => inRange(e.day, range))
      .map((e) => {
        const platform = data.platforms.find((p) => p.id === e.platformId);
        return {
          key: `w${e.id}`,
          day: e.day,
          start: <PlatformDisc platform={platform} />,
          title: platform?.name ?? 'Platform yok',
          sub: [e.packages ? `${e.packages} paket` : null, e.minutes ? formatMinutes(e.minutes) : null, e.area, e.note].filter(Boolean).join(' · '),
          value: `+${formatTL(e.gross + e.tips)}`,
          color: 'good' as const,
          onPress: () => router.push({ pathname: '/kayit', params: { id: String(e.id) } }),
        };
      }),
    ...data.expenses
      .filter((x) => inRange(x.day, range))
      .map((x) => ({
        key: `x${x.id}`,
        day: x.day,
        start: <IconDisc name={x.type} />,
        title: costName(x),
        sub: [x.liters ? `${x.liters.toLocaleString('tr-TR')} litre` : null, x.type === 'diger' ? null : x.note].filter(Boolean).join(' · '),
        value: `−${formatTL(x.amount)}`,
        color: 'text' as const,
        onPress: () => router.push({ pathname: '/masraf', params: { id: String(x.id) } }),
      })),
  ].sort((a, b) => b.day.localeCompare(a.day));

  return (
    <Card title="Kayıtlar">
      {rows.length === 0 ? <Label>Henüz kayıt yok.</Label> : null}
      {rows.slice(0, limit).map((r, i, list) => {
        const newDay = i === 0 || list[i - 1].day !== r.day;
        return (
          <Fragment key={r.key}>
            {showDay && newDay ? (
              <Txt size={13} w="700" color="muted" style={{ paddingTop: i === 0 ? 0 : 12 }}>
                {formatDayName(r.day)}
              </Txt>
            ) : null}
            <ListRow start={r.start} title={r.title} sub={r.sub || undefined} value={r.value} valueColor={r.color} arrow={false} onPress={r.onPress} divider={!(showDay ? newDay : i === 0)} />
          </Fragment>
        );
      })}
      {rows.length > limit ? <Label>{`+${rows.length - limit} kayıt daha`}</Label> : null}
    </Card>
  );
}
