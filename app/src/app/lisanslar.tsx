import { useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import list from '@/legal/lisanslar.json';
import { Label, Txt } from '@/ui/kit';
import { useColors } from '@/ui/theme';

/** Made by scripts/make-licenses.js. */
export default function LicensesScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState<string | null>(null);
  return (
    <FlatList
      data={list.paketler}
      keyExtractor={(p) => p.ad}
      style={{ flex: 1, backgroundColor: c.bg }}
      contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24, maxWidth: 600, width: '100%', alignSelf: 'center' }}
      ListHeaderComponent={<Label>Uygulama bu açık kaynak yazılımlardan yararlanır. Lisans metnini görmek için ada dokun.</Label>}
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open === item.ad }}
          onPress={() => setOpen(open === item.ad ? null : item.ad)}
          style={{ minHeight: 48, justifyContent: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: c.line }}
        >
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Txt w="600" style={{ flex: 1 }}>
              {`${item.ad}${item.surum ? ` ${item.surum}` : ''}`}
            </Txt>
            <Txt size={13} color="muted" style={{ maxWidth: '40%', textAlign: 'right' }}>
              {item.lisans}
            </Txt>
          </View>
          {open === item.ad ? (
            <Txt size={12} color="muted" style={{ paddingTop: 8, lineHeight: 17 }}>
              {list.metinler[item.metin]}
            </Txt>
          ) : null}
        </Pressable>
      )}
    />
  );
}
