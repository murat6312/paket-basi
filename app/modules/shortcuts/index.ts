import { requireOptionalNativeModule } from 'expo';

/** iPhone only: on Android a shortcut opens its link by itself. */
const Shortcuts = requireOptionalNativeModule<{ take(): string | null }>('Shortcuts');

/** The link of the shortcut the app was just opened with, once. */
export const takeShortcut = (): string | null => Shortcuts?.take() ?? null;
