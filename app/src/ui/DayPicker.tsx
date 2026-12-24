import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { addDays, calendarToday, type Day, formatDay, formatMonth, fromDay, monthOf, today, WEEKDAYS_SHORT, weekdayIndex } from '@/lib/dates';

import { Icon } from './icons';
import { Button, Txt } from './kit';
import { useColors } from './theme';

/** Previous and next day with one tap, any other day from the calendar. Days that have not come cannot be picked. */
export function DayPicker({ value, onChange }: { value: Day; onChange: (d: Day) => void }) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const now = today();
  const name = value === now ? 'Bugün' : value === addDays(now, -1) ? 'Dün' : null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Arrow dir="geri" label="Önceki gün" onPress={() => onChange(addDays(value, -1))} />
      <Pressable accessibilityRole="button" accessibilityHint="Takvimi açar" onPress={() => setOpen(true)} style={styles.date}>
        <Icon name="takvim" size={18} color={c.accent} />
        <Txt size={16} w="700">
          {name ? `${name} · ${formatDay(value)}` : formatDay(value)}
        </Txt>
      </Pressable>
      <Arrow dir="ileri" label="Sonraki gün" disabled={value >= calendarToday()} onPress={() => onChange(addDays(value, 1))} />
      {open ? (
        <Calendar
          value={value}
          onClose={() => setOpen(false)}
          onPick={(d) => {
            setOpen(false);
            onChange(d);
          }}
        />
      ) : null}
    </View>
  );
}

export function Arrow({ dir, label, disabled, onPress }: { dir: 'geri' | 'ileri'; label: string; disabled?: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [styles.arrow, { backgroundColor: c.accentSoft, opacity: disabled ? 0.35 : pressed ? 0.6 : 1 }]}
    >
      <Icon name={dir} size={24} color={c.accent} />
    </Pressable>
  );
}

function Calendar({ value, onPick, onClose }: { value: Day; onPick: (d: Day) => void; onClose: () => void }) {
  const c = useColors();
  const now = today();
  const last = calendarToday();
  const [month, setMonth] = useState(monthOf(value));
  const count = fromDay(month.end).getDate();
  const cells: (Day | null)[] = [
    ...Array.from({ length: weekdayIndex(month.start) }, () => null),
    ...Array.from({ length: count }, (_, i) => addDays(month.start, i)),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Pressable accessibilityLabel="Takvimi kapat" style={styles.backdrop} onPress={onClose}>
        {/* Taps inside the sheet must not reach the backdrop. */}
        <Pressable accessible={false} style={[styles.sheet, { backgroundColor: c.card }]} onPress={() => undefined}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Arrow dir="geri" label="Önceki ay" onPress={() => setMonth(monthOf(addDays(month.start, -1)))} />
            <Txt size={17} w="800">
              {formatMonth(month.start.slice(0, 7))}
            </Txt>
            <Arrow dir="ileri" label="Sonraki ay" disabled={month.end >= last} onPress={() => setMonth(monthOf(addDays(month.end, 1)))} />
          </View>
          <View style={styles.grid}>
            {WEEKDAYS_SHORT.map((d) => (
              <Txt key={d} size={12} color="muted" maxFontSizeMultiplier={1.4} style={styles.head}>
                {d}
              </Txt>
            ))}
            {cells.map((day, i) =>
              day == null ? (
                <View key={`bos${i}`} style={styles.cell} />
              ) : (
                <Pressable
                  key={day}
                  accessibilityRole="button"
                  accessibilityLabel={formatDay(day)}
                  accessibilityState={{ selected: day === value, disabled: day > last }}
                  disabled={day > last}
                  onPress={() => onPick(day)}
                  style={styles.cell}
                >
                  <View style={[styles.dayDisc, day === value && { backgroundColor: c.accent }, day === now && day !== value && { borderWidth: 1.5, borderColor: c.accent }]}>
                    <Txt w={day === value ? '800' : '600'} maxFontSizeMultiplier={1.4} color={day === value ? 'accentText' : 'text'} style={day > last ? { opacity: 0.3 } : undefined}>
                      {fromDay(day).getDate()}
                    </Txt>
                  </View>
                </Pressable>
              ),
            )}
          </View>
          <Button kind="secondary" title="Bugüne dön" onPress={() => onPick(now)} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  date: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, flexShrink: 1 },
  arrow: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  sheet: { width: '100%', maxWidth: 400, borderRadius: 24, padding: 18, gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  head: { width: `${100 / 7}%`, textAlign: 'center', paddingVertical: 6 },
  cell: { width: `${100 / 7}%`, height: 48, alignItems: 'center', justifyContent: 'center' },
  dayDisc: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
});
