import { Pressable, Text, View } from 'react-native';

import { addDays, type Day, formatDay, today } from '@/lib/dates';

import { useColors } from './theme';

export function DayPicker({ value, onChange }: { value: Day; onChange: (d: Day) => void }) {
  const c = useColors();
  const isToday = value === today();
  const arrow = (label: string, delta: number, a11y: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y} hitSlop={10} onPress={() => onChange(addDays(value, delta))}>
      <Text style={{ color: c.accent, fontSize: 24, paddingHorizontal: 12 }}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      {arrow('‹', -1, 'Önceki gün')}
      <Pressable accessibilityRole="button" onPress={() => onChange(today())}>
        <Text style={{ color: c.text, fontSize: 16, fontWeight: '600', textAlign: 'center' }}>
          {isToday ? `Bugün · ${formatDay(value)}` : formatDay(value)}
        </Text>
      </Pressable>
      {arrow('›', 1, 'Sonraki gün')}
    </View>
  );
}
