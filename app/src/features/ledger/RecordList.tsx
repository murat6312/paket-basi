import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { formatDayShort, inRange, type Range } from '@/lib/dates';
import { formatMinutes, formatTL } from '@/lib/money';
import { Card, Label, Line } from '@/ui/kit';
import { useColors } from '@/ui/theme';

import type { LedgerData } from './db';
import { EXPENSE_LABELS } from './types';

/** Income and expense rows in a range, newest first; tapping a row opens it for editing. */
export function RecordList({ data, range, showDay, limit = 60 }: { data: LedgerData; range: Range; showDay?: boolean; limit?: number }) {
  const c = useColors();
  const platformName = (id: number | null) => data.platforms.find((p) => p.id === id)?.name ?? 'Platform yok';
  const rows = [
    ...data.entries
      .filter((e) => inRange(e.day, range))
      .map((e) => ({
        key: `w${e.id}`,
        day: e.day,
        left: `${platformName(e.platformId)}${e.minutes ? ` · ${formatMinutes(e.minutes)}` : ''}${e.packages ? ` · ${e.packages} paket` : ''}`,
        right: `+${formatTL(e.gross + e.tips)}`,
        color: c.good,
        onPress: () => router.push({ pathname: '/kayit', params: { id: String(e.id) } }),
      })),
    ...data.expenses
      .filter((x) => inRange(x.day, range))
      .map((x) => ({
        key: `x${x.id}`,
        day: x.day,
        left: `${EXPENSE_LABELS[x.type]}${x.liters ? ` · ${x.liters.toLocaleString('tr-TR')} lt` : ''}`,
        right: `−${formatTL(x.amount)}`,
        color: c.bad,
        onPress: () => router.push({ pathname: '/masraf', params: { id: String(x.id) } }),
      })),
  ].sort((a, b) => b.day.localeCompare(a.day));

  if (rows.length === 0) {
    return (
      <Card>
        <Label>Henüz kayıt yok.</Label>
      </Card>
    );
  }
  return (
    <Card>
      <Label>Kayıtlar (düzeltmek için dokun)</Label>
      {rows.slice(0, limit).map((r) => (
        <Line
          key={r.key}
          onPress={r.onPress}
          left={showDay ? `${formatDayShort(r.day)} · ${r.left}` : r.left}
          right={<Text style={{ color: r.color }}>{r.right}</Text>}
        />
      ))}
      {rows.length > limit ? (
        <View style={{ paddingTop: 6 }}>
          <Label>{`+${rows.length - limit} kayıt daha`}</Label>
        </View>
      ) : null}
    </Card>
  );
}
