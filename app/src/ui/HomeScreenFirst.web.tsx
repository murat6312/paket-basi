import type { AndroidSymbol } from 'expo-symbols';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { INSTALLED, IPHONE } from '@/device/browser.web';

import { Button, Card, Txt } from './kit';
import { SymbolView } from './SymbolView';
import { useColors } from './theme';

export const HOME_SCREEN_FIRST = IPHONE && !INSTALLED;

const STEPS: { icon: AndroidSymbol; title: string; hint: string }[] = [
  { icon: 'ios_share', title: 'Safari’de “Paylaş”a dokun', hint: 'Görünmüyorsa önce adresin yanındaki düğmeye dokun.' },
  { icon: 'add_box', title: '“Ana Ekrana Ekle”yi seç', hint: 'Görünmüyorsa aşağı oka dokun ya da listeyi kaydır.' },
  { icon: 'touch_app', title: '“Ekle”ye dokun', hint: 'Sonra uygulamayı ana ekrandaki simgesinden aç.' },
];

/** Before the introduction: what is written in Safari's own page does not go along to the home screen. */
export function HomeScreenFirst({ onSkip }: { onSkip: () => void }) {
  const c = useColors();
  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 20, paddingTop: 28, gap: 18, width: '100%', maxWidth: 600, alignSelf: 'center' }}>
        <Txt accessibilityRole="header" size={28} w="800" style={{ lineHeight: 35 }}>
          Önce ana ekranına ekle
        </Txt>
        <Txt size={16} color="muted" style={{ lineHeight: 24 }}>
          Bu, Paket Başı’nın deneme sürümü. Kayıtların ana ekrandaki simgenin içinde durur. Burada yazdıkların oraya geçmez.
        </Txt>
        <Card>
          {STEPS.map((s, i) => (
            <View key={s.icon} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 8 }}>
              <View style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: c.accentSoft }}>
                <SymbolView name={{ web: s.icon }} size={26} tintColor={c.accent} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt size={16} w="700">
                  {i + 1}. {s.title}
                </Txt>
                <Txt size={13} color="muted" style={{ lineHeight: 19 }}>
                  {s.hint}
                </Txt>
              </View>
            </View>
          ))}
        </Card>
        <View style={{ flexGrow: 1 }} />
        <Button testID="eklemeden-dene" kind="secondary" title="Eklemeden göz at" onPress={onSkip} />
      </ScrollView>
    </SafeAreaView>
  );
}
