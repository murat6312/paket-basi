import { useSyncExternalStore } from 'react';

// React Native's web half only follows the browser; a theme chosen in the settings is kept here.
const system = window.matchMedia('(prefers-color-scheme: dark)');
const listeners = new Set<() => void>();
let chosen: 'auto' | 'light' | 'dark' = 'auto';

export const colorScheme = (): 'light' | 'dark' => (chosen === 'auto' ? (system.matches ? 'dark' : 'light') : chosen);

function tell() {
  // The page behind the app, the browser's own parts (scroll bars, pickers) and the strip behind the clock.
  document.documentElement.dataset.theme = colorScheme();
  const paper = getComputedStyle(document.documentElement).getPropertyValue('--bg');
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', paper));
  listeners.forEach((l) => l());
}
system.addEventListener('change', tell);

export function setColorScheme(scheme: typeof chosen) {
  if (scheme === chosen) return;
  chosen = scheme;
  tell();
}

export const useColorScheme = () =>
  useSyncExternalStore((l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  }, colorScheme);
