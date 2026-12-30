import type { SymbolViewProps } from 'expo-symbols';
import { Platform, useWindowDimensions, View } from 'react-native';

import type { ExpenseType } from '@/features/ledger/types';

import { SymbolView } from './SymbolView';
import { useColors } from './theme';

type Names = Exclude<SymbolViewProps['name'], string>;

// SF Symbols on iPhone, Material Symbols on Android.
const ICONS = {
  foto: { ios: 'photo.on.rectangle.angled', android: 'photo_library' },
  kamera: { ios: 'camera.fill', android: 'photo_camera' },
  kazanc: { ios: 'banknote.fill', android: 'payments' },
  masraf: { ios: 'doc.text.fill', android: 'receipt_long' },
  saat: { ios: 'clock.fill', android: 'schedule' },
  takvim: { ios: 'calendar', android: 'calendar_month' },
  sabit: { ios: 'arrow.triangle.2.circlepath', android: 'event_repeat' },
  vergi: { ios: 'percent', android: 'percent' },
  bildirim: { ios: 'bell.fill', android: 'notifications' },
  yedek: { ios: 'square.and.arrow.up', android: 'upload_file' },
  geriYukle: { ios: 'arrow.counterclockwise', android: 'restore' },
  kilit: { ios: 'lock.fill', android: 'lock' },
  goster: { ios: 'eye', android: 'visibility' },
  gizle: { ios: 'eye.slash', android: 'visibility_off' },
  tema: { ios: 'circle.lefthalf.filled', android: 'contrast' },
  sil: { ios: 'trash.fill', android: 'delete' },
  sorun: { ios: 'envelope.fill', android: 'mail' },
  belge: { ios: 'doc.plaintext.fill', android: 'description' },
  kod: { ios: 'chevron.left.forwardslash.chevron.right', android: 'code' },
  arkadas: { ios: 'person.2.fill', android: 'group' },
  gizlilik: { ios: 'hand.raised.fill', android: 'privacy_tip' },
  bilgi: { ios: 'info.circle.fill', android: 'info' },
  uyari: { ios: 'exclamationmark.triangle.fill', android: 'error' },
  tamam: { ios: 'checkmark.circle.fill', android: 'check_circle' },
  yildiz: { ios: 'star.fill', android: 'star' },
  kupa: { ios: 'chart.line.uptrend.xyaxis', android: 'trending_up' },
  paylas: { ios: 'square.and.arrow.up', android: 'share' },
  ileri: { ios: 'chevron.right', android: 'chevron_right' },
  geri: { ios: 'chevron.left', android: 'chevron_left' },
  motor: { ios: 'bicycle', android: 'two_wheeler' },
  yakit: { ios: 'fuelpump.fill', android: 'local_gas_station' },
  bakim: { ios: 'wrench.and.screwdriver.fill', android: 'build' },
  lastik: { ios: 'circle.circle.fill', android: 'tire_repair' },
  sigorta: { ios: 'shield.fill', android: 'shield' },
  ceza: { ios: 'exclamationmark.octagon.fill', android: 'gavel' },
  mtv: { ios: 'checkmark.seal.fill', android: 'fact_check' },
  yol: { ios: 'parkingsign.circle.fill', android: 'local_parking' },
  ekipman: { ios: 'backpack.fill', android: 'backpack' },
  kdv: { ios: 'percent', android: 'percent' },
  yemek: { ios: 'fork.knife', android: 'restaurant' },
  telefon: { ios: 'iphone', android: 'smartphone' },
  muhasebeci: { ios: 'plus.forwardslash.minus', android: 'calculate' },
  bagkur: { ios: 'person.text.rectangle.fill', android: 'badge' },
  oda: { ios: 'building.columns.fill', android: 'account_balance' },
  diger: { ios: 'ellipsis', android: 'more_horiz' },
} satisfies Record<string, Names> & Record<ExpenseType, Names>;

export type IconName = keyof typeof ICONS;

/** Decorative: whatever sits next to it carries the words for a screen reader. */
export function Icon({ name, size = 22, color }: { name: IconName; size?: number; color?: string }) {
  const c = useColors();
  // On Android the icon is a letter: with large text it grew out of its box and was cut off.
  const { fontScale } = useWindowDimensions();
  const names: Names = ICONS[name];
  // A browser draws the Android ones, from their font.
  return <SymbolView name={{ ...names, web: names.android }} size={Platform.OS === 'android' ? size / fontScale : size} style={{ width: size, height: size }} tintColor={color ?? c.text} />;
}

/** An icon in a soft round background, at the start of a row. */
export function IconDisc({ name, size = 40 }: { name: IconName; size?: number }) {
  const c = useColors();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={name} size={size * 0.52} color={c.accent} />
    </View>
  );
}
