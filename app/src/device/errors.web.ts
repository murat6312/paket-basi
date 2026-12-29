const KEY = 'son-hatalar';

export const readErrors = (): string | null => localStorage.getItem(KEY);
export const writeErrors = (text: string): void => localStorage.setItem(KEY, text);
export const dropErrors = (): void => localStorage.removeItem(KEY);

export function onAppError(note: (e: unknown) => void): void {
  window.addEventListener('error', (e) => note(e.error ?? e.message));
  window.addEventListener('unhandledrejection', (e) => note(e.reason));
}

export const DEVICE = `tarayıcı sürümü, ${navigator.userAgent}`;
