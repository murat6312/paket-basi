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

  it('rejects a file that is not JSON', () => {
    expect(() => parseBackup('merhaba')).toThrow();
  });
});
