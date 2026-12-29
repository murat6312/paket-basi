import { Appearance } from 'react-native';

export { useColorScheme } from 'react-native';

/** `auto` follows the phone. */
export const setColorScheme = (scheme: 'auto' | 'light' | 'dark') => Appearance.setColorScheme(scheme);
