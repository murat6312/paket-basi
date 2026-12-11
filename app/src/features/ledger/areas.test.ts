import { areaKey, areaLabels, cleanArea, recentAreas } from './areas';
import type { WorkEntry } from './types';

let nextId = 1;
const work = (day: string, area: string | null): WorkEntry => ({
  id: nextId++,
  day,
  platformId: 1,
  minutes: 600,
  packages: 30,
  gross: 300000,
  tips: 0,
  km: null,
  area,
  startMinute: null,
  note: null,
  source: 'elle',
});

describe('district names', () => {
  it('cleans what the courier typed', () => {
    expect(cleanArea('  Kadıköy  ')).toBe('Kadıköy');
    expect(cleanArea('Küçük   Çekmece')).toBe('Küçük Çekmece');
    expect(cleanArea('   ')).toBeNull();
    expect(cleanArea(null)).toBeNull();
    expect(cleanArea('a'.repeat(60))).toHaveLength(40);
  });

  it('treats spellings with and without Turkish letters as one district', () => {
    expect(areaKey('Kadıköy')).toBe(areaKey(' KADIKÖY'));
    expect(areaKey('Kadıköy')).toBe(areaKey('kadikoy'));
    expect(areaKey('Şişli')).toBe(areaKey('SISLI'));
    expect(areaKey('Kadıköy')).not.toBe(areaKey('Üsküdar'));
  });

  // Entries arrive newest first, as the ledger loads them.
  const entries = [
    work('2026-12-10', 'Kadıköy'),
    work('2026-12-09', null),
    work('2026-12-08', 'Üsküdar'),
    work('2026-12-07', 'kadikoy'),
    work('2026-12-06', 'Ataşehir'),
  ];

  it('lists recent districts once each, newest first', () => {
    expect(recentAreas(entries)).toEqual(['Kadıköy', 'Üsküdar', 'Ataşehir']);
    expect(recentAreas(entries, 2)).toEqual(['Kadıköy', 'Üsküdar']);
    expect(recentAreas([])).toEqual([]);
  });

  it('names each district by its spelling with Turkish letters when used as often', () => {
    const labels = areaLabels(entries);
    expect(labels.get(areaKey('KADIKOY'))).toBe('Kadıköy');
    expect(labels.size).toBe(3);
    // The ASCII spelling typed last does not replace the Turkish one.
    expect(areaLabels([work('2026-12-11', 'kadikoy'), work('2026-12-10', 'KADIKÖY')]).get('kadikoy')).toBe('KADIKÖY');
    expect(recentAreas([work('2026-12-11', 'kadikoy'), work('2026-12-10', 'KADIKÖY')])).toEqual(['KADIKÖY']);
  });

  it('prefers the spelling used most often', () => {
    const list = [work('2026-12-11', 'KADIKÖY'), work('2026-12-10', 'Kadıköy'), work('2026-12-09', 'Kadıköy')];
    expect(areaLabels(list).get('kadikoy')).toBe('Kadıköy');
  });
});
