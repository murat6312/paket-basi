import { router } from 'expo-router';
import { Pressable } from 'react-native';

import { inRange, type Range } from '@/lib/dates';
import { Notice } from '@/ui/kit';

import type { Summary } from './calc';
import type { WorkEntry } from './types';

/** Says that the figure per hour leaves some days out. A tap opens the newest entry that lacks its hours. */
export function MissingHours({ summary, entries, range }: { summary: Summary; entries: WorkEntry[]; range: Range }) {
  const { workedDays, daysWithoutHours, minutes } = summary;
  const missing = entries.find((e) => e.minutes === 0 && inRange(e.day, range));
  if (!missing) return null;
  const text =
    workedDays === 1
      ? minutes === 0
        ? 'Çalıştığın saat yazılı değil. Eklemek için dokun.'
        : 'Bir kaydın saati yazılı değil; saat başı net öbür kayıttan hesaplandı. Eklemek için dokun.'
      : minutes === 0
        ? `${workedDays} günün hiçbirinde saat yazılı değil. Eklemek için dokun.`
        : `${workedDays} günün ${daysWithoutHours} gününde saat yazılı değil; saat başı net, saati yazılı kayıtlardan hesaplandı. Eklemek için dokun.`;
  return (
    <Pressable
      testID="saat-eksik"
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/kayit', params: { id: String(missing.id) } })}
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
    >
      <Notice tone="bilgi">{text}</Notice>
    </Pressable>
  );
}
