/**
 * Links that open the photo screen. Photos sent from another app's share menu arrive as "kuryedefteri://expo-sharing".
 * `an` makes every link a new one, so the screen acts on it also when it is open already.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  if (path.includes('://expo-sharing')) return `/tara?kaynak=paylasim&an=${Date.now()}`;
  return /\/tara\?kaynak=(galeri|kamera)$/.test(path) ? `${path}&an=${Date.now()}` : path;
}
