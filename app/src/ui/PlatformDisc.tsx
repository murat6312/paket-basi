import { View } from 'react-native';

import type { Platform } from '@/features/ledger/types';

import { IconDisc } from './icons';
import { Txt } from './kit';

/** A platform as a round mark in its colour with its first letter. */
export function PlatformDisc({ platform, size = 40 }: { platform: Platform | undefined; size?: number }) {
  if (!platform) return <IconDisc name="motor" size={size} />;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: platform.color, alignItems: 'center', justifyContent: 'center' }}>
      <Txt size={size * 0.45} w="800" style={{ color: '#FFFFFF' }}>
        {platform.name.slice(0, 1).toLocaleUpperCase('tr-TR')}
      </Txt>
    </View>
  );
}
