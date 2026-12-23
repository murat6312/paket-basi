import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Txt } from './kit';
import { useColors } from './theme';

const SECONDS = 6;
/** The tab bar's height, which the message stands above. */
const TAB_BAR = 80;

type Message = { text: string; undo?: () => void };

let tell: ((m: Message) => void) | null = null;

/** A short line at the bottom that goes away by itself, with a button that takes the action back. */
export function showToast(text: string, undo?: () => void) {
  tell?.({ text, undo });
}

/** Stands once in the root layout, over all screens. */
export function ToastHost() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [message, setMessage] = useState<Message | null>(null);
  const [shown] = useState(() => new Animated.Value(0));

  useEffect(() => {
    tell = setMessage;
    return () => {
      tell = null;
    };
  }, []);
  useEffect(() => {
    if (!message) return;
    AccessibilityInfo.announceForAccessibility(message.text);
    const slide = (toValue: number, done?: () => void) => Animated.timing(shown, { toValue, duration: 180, useNativeDriver: true }).start(done);
    slide(1);
    const timer = setTimeout(() => slide(0, () => setMessage(null)), SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [message, shown]);

  if (!message) return null;
  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: 16,
        right: 16,
        bottom: insets.bottom + TAB_BAR + 8,
        maxWidth: 568,
        alignSelf: 'center',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        minHeight: 52,
        paddingLeft: 18,
        paddingRight: 6,
        borderRadius: 16,
        backgroundColor: c.text,
        opacity: shown,
        transform: [{ translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }],
      }}
    >
      <Txt w="600" color="bg" style={{ flex: 1 }}>
        {message.text}
      </Txt>
      {message.undo ? (
        <Pressable
          testID="geri-al"
          accessibilityRole="button"
          onPress={() => {
            setMessage(null);
            message.undo?.();
          }}
          style={({ pressed }) => ({ minHeight: 48, justifyContent: 'center', paddingHorizontal: 12, opacity: pressed ? 0.6 : 1 })}
        >
          <Txt w="800" color="bg" style={{ textDecorationLine: 'underline' }}>
            Geri al
          </Txt>
        </Pressable>
      ) : null}
    </Animated.View>
  );
}
