import { router } from 'expo-router';
import { Fragment, useState } from 'react';

import { formatDayName, inRange, type Range } from '@/lib/dates';
import { formatMinutes, formatTL } from '@/lib/money';
import { IconDisc } from '@/ui/icons';
import { Button, Card, Chips, Label, ListRow, Segmented, Txt } from '@/ui/kit';
import { PlatformDisc } from '@/ui/PlatformDisc';

import type { LedgerData } from './db';
import { costName, EXPENSE_LABELS, EXPENSE_TYPES, type ExpenseType } from './types';

const PAGE = 60;
type Kind = 'hepsi' | 'kazanc' | 'masraf';
const KINDS: { value: Kind; label: string }[] = [
  { value: 'hepsi', label: 'Hepsi' },
  { value: 'kazanc', label: 'Kazanç' },
  { value: 'masraf', label: 'Masraf' },
];

/** Income and expense rows in a range, newest first; tapping a row opens it for editing. `showDay`: a longer list, with the days and a filter. */
export function RecordList({ data, range, showDay }: { data: LedgerData; range: Range; showDay?: boolean }) {
  const [kind, setKind] = useState<Kind>('hepsi');
  const [type, setType] = useState<ExpenseType | 'hepsi'>('hepsi');
  const [limit, setLimit] = useState(PAGE);
  const entries = data.entries.filter((e) => inRange(e.day, range));
  const expenses = data.expenses.filter((x) => inRange(x.day, range));
  const types = EXPENSE_TYPES.filter((t) => expenses.some((x) => x.type === t));
  // A type chosen in one period may have no rows in the next.
  const only = kind === 'masraf' && type !== 'hepsi' && types.includes(type) ? type : null;

  const rows = [
    ...entries
      .filter(() => kind !== 'masraf')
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
    ...expenses
      .filter((x) => kind !== 'kazanc' && (only == null || x.type === only))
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
      {showDay && entries.length > 0 && expenses.length > 0 ? <Segmented options={KINDS} value={kind} onChange={setKind} /> : null}
      {kind === 'masraf' && types.length > 1 ? (
        <Chips options={[{ value: 'hepsi' as const, label: 'Bütün masraflar' }, ...types.map((t) => ({ value: t, label: EXPENSE_LABELS[t] }))]} value={only ?? 'hepsi'} onChange={setType} />
      ) : null}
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
      {rows.length > limit ? <Button kind="secondary" title={`Daha göster (${rows.length - limit} kayıt)`} onPress={() => setLimit(limit + PAGE)} /> : null}
    </Card>
  );
}
