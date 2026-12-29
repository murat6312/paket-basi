import { setColorScheme } from '@/device/color-scheme';

export type Theme = 'sistem' | 'acik' | 'koyu';
export const THEME_SETTING = 'tema';
export const THEMES: { value: Theme; label: string }[] = [
  { value: 'sistem', label: 'Telefonla aynı' },
  { value: 'acik', label: 'Açık' },
  { value: 'koyu', label: 'Koyu' },
];

export const readTheme = (settings: Record<string, string>): Theme => (settings[THEME_SETTING] as Theme | undefined) ?? 'sistem';

export function applyTheme(settings: Record<string, string>): void {
  setColorScheme(({ sistem: 'auto', acik: 'light', koyu: 'dark' } as const)[readTheme(settings)]);
}
