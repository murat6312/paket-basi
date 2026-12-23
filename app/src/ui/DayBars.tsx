import { Pressable, View } from 'react-native';

import { type Day, formatDay, fromDay, WEEKDAYS_SHORT, weekdayIndex } from '@/lib/dates';
import { formatTL } from '@/lib/money';

import { Txt } from './kit';
import { useColors } from './theme';

const HEIGHT = 88;

/** What each day left, as bars from a shared zero line; a day that cost more than it earned hangs below it. */
export function DayBars({ days, selected, onSelect }: { days: { day: Day; net: number }[]; selected: Day; onSelect: (d: Day) => void }) {
  const c = useColors();
  const up = Math.max(0, ...days.map((d) => d.net));
  const down = Math.max(0, ...days.map((d) => -d.net));
  const scale = HEIGHT / (up + down || 1);
  // Without any figure yet the zero line belongs at the bottom, where the bars will stand.
  const zero = up + down === 0 ? HEIGHT : Math.round(up * scale);
  return (
    <View style={{ flexDirection: 'row' }}>
      {days.map(({ day, net }) => {
        const on = day === selected;
        const h = net === 0 ? 0 : Math.max(3, Math.abs(net) * scale);
        return (
          <Pressable
            key={day}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${formatDay(day)}, net ${formatTL(net)}`}
            onPress={() => onSelect(day)}
            style={{ flex: 1, alignItems: 'center', gap: 6 }}
          >
            <View style={{ height: HEIGHT + 4, alignSelf: 'stretch' }}>
              <View style={{ position: 'absolute', left: 0, right: 0, top: zero, height: 1, backgroundColor: c.line }} />
              <View
                style={{
                  position: 'absolute',
                  alignSelf: 'center',
                  width: 22,
                  height: h,
                  top: net >= 0 ? zero - h : zero,
                  backgroundColor: on ? c.accent : c.barRest,
                  borderTopLeftRadius: net >= 0 ? 4 : 0,
                  borderTopRightRadius: net >= 0 ? 4 : 0,
                  borderBottomLeftRadius: net >= 0 ? 0 : 4,
                  borderBottomRightRadius: net >= 0 ? 0 : 4,
                }}
              />
            </View>
            <View style={{ alignItems: 'center', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 4, backgroundColor: on ? c.accentSoft : undefined }}>
              <Txt size={12} w={on ? '700' : '500'} color={on ? 'text' : 'muted'}>
                {WEEKDAYS_SHORT[weekdayIndex(day)]}
              </Txt>
              <Txt size={13} w={on ? '800' : '600'} color={on ? 'text' : 'muted'}>
                {fromDay(day).getDate()}
              </Txt>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
