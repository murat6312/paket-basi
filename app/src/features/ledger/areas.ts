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

/** Districts already used, most recent first, each in its latest spelling. `entries` come newest first. */
export function recentAreas(entries: WorkEntry[], limit = 6): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const e of entries) {
    if (!e.area) continue;
    const key = areaKey(e.area);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(e.area);
    if (out.length === limit) break;
  }
  return out;
}

/** Display name for each district key, in its latest spelling. */
export function areaLabels(entries: WorkEntry[]): Map<string, string> {
  const labels = new Map<string, string>();
  for (const e of entries) {
    if (!e.area) continue;
    const key = areaKey(e.area);
    if (!labels.has(key)) labels.set(key, e.area);
  }
  return labels;
}
