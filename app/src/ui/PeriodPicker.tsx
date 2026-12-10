import { Pressable, Text, View } from 'react-native';

import { addDays, type Day, formatDayShort, formatMonth, monthOf, type Range, weekOf, yearOf } from '@/lib/dates';

import { Segmented } from './kit';
import { useColors } from './theme';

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
  onChange,
}: {
  period: Period;
  anchor: Day;
  onChange: (period: Period, anchor: Day) => void;
}) {
  const c = useColors();
  const r = rangeFor(period, anchor);
  const arrow = (text: string, dir: 1 | -1, a11y: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y} hitSlop={10} onPress={() => onChange(period, shift(period, anchor, dir))}>
      <Text style={{ color: c.accent, fontSize: 24, paddingHorizontal: 12 }}>{text}</Text>
    </Pressable>
  );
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
        {arrow('‹', -1, 'Önceki dönem')}
        <Text style={{ color: c.text, fontSize: 16, fontWeight: '600' }}>{label(period, r)}</Text>
        {arrow('›', 1, 'Sonraki dönem')}
      </View>
    </View>
  );
}
