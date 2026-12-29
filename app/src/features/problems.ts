import { Linking, Share } from 'react-native';

import { APP_NAME, APP_VERSION, CONTACT_EMAIL } from '@/config';
import { DEVICE, dropErrors, onAppError, readErrors, writeErrors } from '@/device/errors';

const KEEP = 5;

/** The last errors stay on the phone and leave it only inside a report the courier sends. */
function lastErrors(): string[] {
  try {
    return JSON.parse(readErrors() ?? '[]') as string[];
  } catch {
    return [];
  }
}

export function noteError(e: unknown): void {
  const text = e instanceof Error ? `${e.name}: ${e.message}\n${(e.stack ?? '').split('\n').slice(1, 6).join('\n')}` : String(e);
  try {
    writeErrors(JSON.stringify([`${new Date().toISOString()} ${text}`, ...lastErrors()].slice(0, KEEP)));
  } catch {
    // The storage is full: nothing to keep it in.
  }
}

export const forgetErrors = dropErrors;

/** Notes the errors that close the app, so a report after the next start still carries them. */
export const watchErrors = (): void => onAppError(noteError);

/** Opens a message that already says which app and phone it is about. The courier sees all of it before sending. */
export async function reportProblem(): Promise<void> {
  const errors = lastErrors();
  const body = [
    'Ne oldu? (buraya yaz)',
    '',
    '',
    '---',
    `${APP_NAME} ${APP_VERSION}, ${DEVICE}`,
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
