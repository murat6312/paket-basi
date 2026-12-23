import { View } from 'react-native';

import { addDays, type Day, formatDayShort, formatMonth, monthOf, type Range, weekOf, yearOf } from '@/lib/dates';

import { Arrow } from './DayPicker';
import { Segmented, Txt } from './kit';

export type Period = 'hafta' | 'ay' | 'yil';

export function rangeFor(period: Period, anchor: Day): Range {
  return period === 'hafta' ? weekOf(anchor) : period === 'ay' ? monthOf(anchor) : yearOf(anchor);
}

function shift(period: Period, anchor: Day, dir: 1 | -1): Day {
  if (period === 'hafta') return addDays(anchor, 7 * dir);
  const [y, m] = anchor.split('-').map(Number);
  if (period === 'ay') {
    const d = new Date(y, m - 1 + dir, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  }
  return `${y + dir}-01-01`;
}

function label(period: Period, r: Range): string {
  if (period === 'hafta') return `${formatDayShort(r.start)} – ${formatDayShort(r.end)}`;
  if (period === 'ay') return formatMonth(r.start.slice(0, 7));
  return r.start.slice(0, 4);
}

export function PeriodPicker({
  period,
  anchor,
  now,
  onChange,
}: {
  period: Period;
  anchor: Day;
  /** Today: there is nothing to see after its period. */
  now: Day;
  onChange: (period: Period, anchor: Day) => void;
}) {
  const r = rangeFor(period, anchor);
  return (
    <View style={{ gap: 8 }}>
      <Segmented
        options={[
          { value: 'hafta', label: 'Hafta' },
          { value: 'ay', label: 'Ay' },
          { value: 'yil', label: 'Yıl' },
        ]}
        value={period}
        onChange={(p) => onChange(p, anchor)}
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Arrow dir="geri" label="Önceki dönem" onPress={() => onChange(period, shift(period, anchor, -1))} />
        <Txt size={17} w="700">
          {label(period, r)}
        </Txt>
        <Arrow dir="ileri" label="Sonraki dönem" disabled={r.end >= now} onPress={() => onChange(period, shift(period, anchor, 1))} />
      </View>
    </View>
  );
}
