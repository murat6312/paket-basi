import type { SymbolViewProps } from 'expo-symbols';
import { Text } from 'react-native';

/**
 * The one of expo-symbols draws an empty box first, on every new screen again. Here the page itself loads the font
 * (public/index.html), and the font turns the name of an icon into its drawing.
 */
export function SymbolView({ name, size = 24, tintColor, style }: SymbolViewProps) {
  return (
    <Text aria-hidden style={[{ fontFamily: 'Material Symbols', fontSize: size, lineHeight: size, width: size, height: size, overflow: 'hidden', color: tintColor }, style]}>
      {typeof name === 'object' ? name.web : null}
    </Text>
  );
}
