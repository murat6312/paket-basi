/** Photos sent from another app's share menu arrive as "kuryedefteri://expo-sharing"; the photo screen picks them up. */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  return path.includes('://expo-sharing') ? '/tara?kaynak=paylasim' : path;
}
