import { parseBackup } from './backup';

const data = { platforms: [], entries: [], expenses: [], recurring: [], settings: {} };

describe('parseBackup', () => {
  it('accepts a backup written by the app', () => {
    expect(parseBackup(JSON.stringify({ app: 'kurye-defteri', version: 1, exportedAt: 'x', data }))).toEqual(data);
  });

  it.each([
    ['another app', { app: 'baska', version: 1, data }],
    ['a newer format', { app: 'kurye-defteri', version: 2, data }],
    ['missing rows', { app: 'kurye-defteri', version: 1, data: { platforms: [] } }],
  ])('rejects %s', (_, json) => {
    expect(() => parseBackup(JSON.stringify(json))).toThrow('Kurye Defteri yedeği değil');
  });

  it('restores a backup written before district and shift start existed', () => {
    const old = {
      platforms: [{ id: 1, name: 'Getir', color: '#000', active: true }],
      entries: [{ id: 4, day: '2026-12-01', platformId: 1, minutes: 480, packages: 30, gross: 250000, tips: 0, km: 95, note: null, source: 'elle' }],
      expenses: [{ id: 2, day: '2026-12-01', type: 'yakit', amount: 40000, liters: 8, note: null, source: 'foto' }],
    };
    const restored = parseBackup(JSON.stringify({ app: 'kurye-defteri', version: 1, data: old }));
    expect(restored.entries).toEqual([{ ...old.entries[0], area: null, startMinute: null }]);
    expect(restored.expenses).toEqual(old.expenses);
    expect(restored.recurring).toEqual([]);
    expect(restored.settings).toEqual({});
  });

  it('keeps district and shift start from a new backup', () => {
    const entry = { id: 4, day: '2026-12-01', platformId: 1, minutes: 480, packages: 30, gross: 250000, tips: 0, km: null, area: 'Kadıköy', startMinute: 1110, note: null, source: 'elle' };
    const restored = parseBackup(JSON.stringify({ app: 'kurye-defteri', version: 1, data: { ...data, entries: [entry] } }));
    expect(restored.entries).toEqual([entry]);
  });

  it('rejects a file that is not JSON', () => {
    expect(() => parseBackup('merhaba')).toThrow();
  });
});
