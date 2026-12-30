import { Image } from 'expo-image';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Txt } from '@/ui/kit';

/** The photo over the whole screen, as wide as the phone; a tap enlarges it further. */
export function PhotoViewer({ uri, onClose }: { uri: string; onClose: () => void }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [ratio, setRatio] = useState(1.8);
  const [large, setLarge] = useState(false);
  const w = large ? width * 2.2 : width;
  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View style={{ flex: 1, backgroundColor: '#000000' }}>
        <ScrollView contentContainerStyle={{ minHeight: height, justifyContent: 'center', paddingTop: insets.top + 60, paddingBottom: insets.bottom + 24 }}>
          <ScrollView horizontal style={{ flexGrow: 0 }}>
            <Pressable accessibilityRole="imagebutton" accessibilityLabel={large ? 'Görüntüyü küçült' : 'Görüntüyü daha da büyüt'} onPress={() => setLarge(!large)}>
              <Image source={{ uri }} style={{ width: w, height: w * ratio }} contentFit="contain" onLoad={(e) => setRatio(e.source.height / e.source.width)} />
            </Pressable>
          </ScrollView>
        </ScrollView>
        <Pressable
          accessibilityRole="button"
          onPress={onClose}
          style={({ pressed }) => ({
            position: 'absolute',
            top: insets.top + 8,
            right: 12,
            minHeight: 48,
            paddingHorizontal: 20,
            borderRadius: 24,
            justifyContent: 'center',
            backgroundColor: '#FFFFFF',
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <Txt w="700" style={{ color: '#000000' }}>
            Kapat
          </Txt>
        </Pressable>
      </View>
    </Modal>
  );
}
