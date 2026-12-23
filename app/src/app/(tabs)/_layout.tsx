import { NativeTabs } from 'expo-router/native-tabs';

import { useWindowDimensions } from 'react-native';

import { useColors } from '@/ui/theme';

export default function TabLayout() {
  const c = useColors();
  // The bar has a fixed height: beyond this size its words were cut short and pushed the icons out.
  const { fontScale } = useWindowDimensions();
  const fontSize = (12 * Math.min(fontScale, 1.2)) / fontScale;
  return (
    <NativeTabs
      backgroundColor={c.card}
      tintColor={c.accent}
      indicatorColor={c.accentSoft}
      rippleColor={c.accentSoft}
      iconColor={{ default: c.muted, selected: c.accent }}
      labelStyle={{ default: { color: c.muted, fontSize }, selected: { color: c.text, fontSize } }}
      labelVisibilityMode="labeled"
    >
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Bugün</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="sun.max.fill" md="today" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="ozet">
        <NativeTabs.Trigger.Label>Özet</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="chart.bar.fill" md="bar_chart" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="karsilastir">
        <NativeTabs.Trigger.Label>Karşılaştır</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="arrow.up.arrow.down" md="swap_vert" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="ayarlar">
        <NativeTabs.Trigger.Label>Ayarlar</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="gearshape.fill" md="settings" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
