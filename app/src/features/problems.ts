import { File, Paths } from 'expo-file-system';
import { Linking, Platform, Share } from 'react-native';

import { APP_NAME, APP_VERSION, CONTACT_EMAIL } from '@/config';

const KEEP = 5;

/** The last errors stay on the phone and leave it only inside a report the courier sends. */
const errorFile = () => new File(Paths.document, 'son-hatalar.json');

function lastErrors(): string[] {
  try {
    const file = errorFile();
    return file.exists ? (JSON.parse(file.textSync()) as string[]) : [];
  } catch {
    return [];
  }
}

export function noteError(e: unknown): void {
  const text = e instanceof Error ? `${e.name}: ${e.message}\n${(e.stack ?? '').split('\n').slice(1, 6).join('\n')}` : String(e);
  try {
    errorFile().write(JSON.stringify([`${new Date().toISOString()} ${text}`, ...lastErrors()].slice(0, KEEP)));
  } catch {
    // The storage is full: nothing to keep it in.
  }
}

export function forgetErrors(): void {
  const file = errorFile();
  if (file.exists) file.delete();
}

/** Notes the errors that close the app, so a report after the next start still carries them. */
export function watchErrors(): void {
  const before = ErrorUtils.getGlobalHandler();
  ErrorUtils.setGlobalHandler((e, isFatal) => {
    noteError(e);
    before(e, isFatal);
  });
}

/** Opens a message that already says which app and phone it is about. The courier sees all of it before sending. */
export async function reportProblem(): Promise<void> {
  const errors = lastErrors();
  const body = [
    'Ne oldu? (buraya yaz)',
    '',
    '',
    '---',
    `${APP_NAME} ${APP_VERSION}, ${Platform.OS === 'ios' ? 'iOS' : 'Android'} ${Platform.Version}`,
    ...(errors.length ? ['Son hatalar:', ...errors] : []),
  ].join('\n');
  const subject = `${APP_NAME}: sorun bildirimi`;
  if (CONTACT_EMAIL) {
    try {
      await Linking.openURL(`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
      return;
    } catch {
      // No mail app: the share menu below reaches the others.
    }
  }
  await Share.share({ title: subject, message: body });
}
