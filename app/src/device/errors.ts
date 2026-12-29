import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

/** Where the last errors are kept. */
const errorFile = () => new File(Paths.document, 'son-hatalar.json');

export function readErrors(): string | null {
  const file = errorFile();
  return file.exists ? file.textSync() : null;
}

export function writeErrors(text: string): void {
  errorFile().write(text);
}

export function dropErrors(): void {
  const file = errorFile();
  if (file.exists) file.delete();
}

/** Errors no screen has caught; the app closes after them. */
export function onAppError(note: (e: unknown) => void): void {
  const before = ErrorUtils.getGlobalHandler();
  ErrorUtils.setGlobalHandler((e, isFatal) => {
    note(e);
    before(e, isFatal);
  });
}

export const DEVICE = `${Platform.OS === 'ios' ? 'iOS' : 'Android'} ${Platform.Version}`;
