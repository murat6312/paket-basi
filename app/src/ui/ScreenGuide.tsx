import { View } from 'react-native';

import { APP_NAME } from '@/config';

import { Icon, type IconName } from './icons';
import { Label, Txt } from './kit';
import { useColors } from './theme';

const SCREENS: { icon: IconName; title: string; text: string }[] = [
  { icon: 'kazanc', title: 'Yemeksepeti kazancı', text: 'Menü › Ödemeler. Listedeki her gün ayrı kayıt olur.' },
  { icon: 'saat', title: 'Yemeksepeti saatleri', text: 'Slotlar › Geçmiş. Süre ve başlangıç o günün kazancına yazılır.' },
  { icon: 'motor', title: 'Diğer platformlar', text: 'Günün toplam kazancının göründüğü ekran.' },
  { icon: 'oda', title: 'Banka ya da cüzdan', text: 'Hesap hareketleri. Yatan ödemeler ve kartla alınan yakıt çıkar.' },
  { icon: 'masraf', title: 'Fişler', text: 'Yakıt, bakım, lastik fişinin düz ve net bir fotoğrafı.' },
];

/** Which screens are worth a screenshot. */
export function ScreenGuide() {
  const c = useColors();
  return (
    <View style={{ gap: 14 }}>
      {SCREENS.map((s) => (
        <View key={s.title} style={{ flexDirection: 'row', gap: 12 }}>
          <Icon name={s.icon} size={24} color={c.accent} />
          <View style={{ flex: 1 }}>
            <Txt w="700">{s.title}</Txt>
            <Txt size={14} color="muted" style={{ lineHeight: 20 }}>
              {s.text}
            </Txt>
          </View>
        </View>
      ))}
      <Label>{`${APP_NAME} hiçbir platforma bağlı değildir. Görüntüyü sen seçersin; platform hesabına girmez, şifreni istemez.`}</Label>
    </View>
  );
}
