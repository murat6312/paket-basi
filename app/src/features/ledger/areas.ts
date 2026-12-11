// The district (ilçe) a shift was worked in. Free text: the courier types it once and picks it from chips afterwards.

import { fold } from '../scan/parse';
import type { WorkEntry } from './types';

const MAX_LENGTH = 40;

/** Trims and collapses spaces; null when nothing is left. */
export function cleanArea(input: string | null | undefined): string | null {
  const s = (input ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_LENGTH).trim();
  return s || null;
}

/** "Kadıköy", "kadikoy" and " KADIKÖY " are the same district. */
export function areaKey(name: string): string {
  return fold(name).trim();
}

/**
 * Display name for each district key: the spelling used most often; on a tie the one with Turkish letters
 * ("Kadıköy" over "kadikoy") and then the latest. `entries` come newest first.
 */
export function areaLabels(entries: WorkEntry[]): Map<string, string> {
  const counts = new Map<string, Map<string, number>>();
  for (const e of entries) {
    if (!e.area) continue;
    const key = areaKey(e.area);
    const spellings = counts.get(key) ?? new Map<string, number>();
    spellings.set(e.area, (spellings.get(e.area) ?? 0) + 1);
    counts.set(key, spellings);
  }
  const turkish = (s: string) => (/[çğıöşüÇĞİÖŞÜ]/.test(s) ? 1 : 0);
  const labels = new Map<string, string>();
  for (const [key, spellings] of counts) {
    // Map order is first seen, which is the latest; a stable sort keeps it on a full tie.
    const best = [...spellings].sort(([sa, na], [sb, nb]) => nb - na || turkish(sb) - turkish(sa))[0][0];
    labels.set(key, best);
  }
  return labels;
}

/** Districts already used, most recent first, each by its `areaLabels` name. `entries` come newest first. */
export function recentAreas(entries: WorkEntry[], limit = 6): string[] {
  const labels = areaLabels(entries);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const e of entries) {
    if (!e.area) continue;
    const key = areaKey(e.area);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(labels.get(key) ?? e.area);
    if (out.length === limit) break;
  }
  return out;
}
