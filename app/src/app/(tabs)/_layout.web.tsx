import type { AndroidSymbol } from 'expo-symbols';
import { Tabs } from 'expo-router/js-tabs';

import { SymbolView } from '@/ui/SymbolView';
import { FONT, useColors } from '@/ui/theme';

const TABS: { name: string; title: string; icon: AndroidSymbol }[] = [
  { name: 'index', title: 'Bugün', icon: 'today' },
  { name: 'ozet', title: 'Özet', icon: 'bar_chart' },
  { name: 'karsilastir', title: 'Karşılaştır', icon: 'swap_vert' },
  { name: 'ayarlar', title: 'Ayarlar', icon: 'settings' },
];

/** The phone's own tab bar has no browser half with icons, so this one is drawn. */
export default function TabLayout() {
  const c = useColors();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: { backgroundColor: c.card, borderTopColor: c.line, height: 'auto', minHeight: 60, paddingTop: 6 },
        tabBarLabelStyle: { fontFamily: FONT, fontWeight: '700', fontSize: 12, marginBottom: 6 },
        sceneStyle: { backgroundColor: c.bg },
      }}
    >
      {TABS.map((t) => (
        <Tabs.Screen key={t.name} name={t.name} options={{ title: t.title, tabBarIcon: ({ color }) => <SymbolView name={{ web: t.icon }} size={24} tintColor={color} /> }} />
      ))}
    </Tabs>
  );
}
