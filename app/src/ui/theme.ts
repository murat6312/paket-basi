import { useColorScheme } from 'react-native';

const light = {
  bg: '#F6F5F2',
  card: '#FFFFFF',
  text: '#1D1D1B',
  muted: '#6B6A66',
  line: '#E3E1DC',
  accent: '#D9480F',
  accentText: '#FFFFFF',
  good: '#2B8A3E',
  bad: '#C92A2A',
  input: '#F6F5F2',
};

const dark: typeof light = {
  bg: '#161614',
  card: '#22221F',
  text: '#F1EFE9',
  muted: '#A3A19B',
  line: '#3A3934',
  accent: '#FF8A4C',
  accentText: '#1D1D1B',
  good: '#69DB7C',
  bad: '#FF8787',
  input: '#161614',
};

export type Colors = typeof light;

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}
