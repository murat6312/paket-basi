import { useColorScheme } from '@/device/color-scheme';

const light = {
  bg: '#F4F1EC',
  card: '#FFFFFF',
  text: '#1B1A18',
  muted: '#66625B',
  line: '#E7E2DA',
  /** The outline of what can be tapped or typed in; three times as dark as what is around it. */
  edge: '#8C857A',
  accent: '#C23E0B',
  accentText: '#FFFFFF',
  /** Behind icons and selected rows. */
  accentSoft: '#FDEEE5',
  /** Bars that are not the highlighted one. */
  barRest: '#EDA583',
  /** The orange receipt that carries the main figure; white text on it stays readable in sunlight. */
  hero: '#BB3A09',
  heroText: '#FFFFFF',
  heroMuted: '#FFE9DE',
  heroLine: '#E58A64',
  good: '#22783A',
  bad: '#C02626',
  badSoft: '#FCEBEB',
  input: '#F7F5F1',
};

const dark: typeof light = {
  bg: '#131211',
  card: '#201E1C',
  text: '#F4F1EB',
  muted: '#A9A49B',
  line: '#37332F',
  edge: '#837C72',
  accent: '#FF8A4C',
  accentText: '#1B1A18',
  accentSoft: '#3B2618',
  barRest: '#8A4B2C',
  hero: '#B43708',
  heroText: '#FFFFFF',
  heroMuted: '#FFE1D2',
  heroLine: '#DA7A52',
  good: '#69DB7C',
  bad: '#FF8787',
  badSoft: '#3A2020',
  input: '#2A2724',
};

export type Colors = typeof light;

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}

/** Embedded in the app with its weights (expo-font in app.json), so `fontWeight` picks the right file. */
export const FONT = 'Manrope';
