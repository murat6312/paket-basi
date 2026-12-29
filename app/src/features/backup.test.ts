/// <reference types="node" />
import { isLocked, openBackup, parseBackup } from './backup';
import { lockText } from './backup-lock';

// The phone's AES-GCM, replaced by Node's; the same nonce + text + tag layout.
jest.mock('expo-crypto', () => {
  const crypto = jest.requireActual<typeof import('node:crypto')>('node:crypto');
  return {
    getRandomBytes: (n: number) => new Uint8Array(crypto.randomBytes(n)),
    AESEncryptionKey: { import: async (bytes: Uint8Array) => bytes },
    AESSealedData: { fromCombined: (base64: string) => Buffer.from(base64, 'base64') },
    aesEncryptAsync: async (text: Uint8Array, key: Uint8Array) => {
      const nonce = crypto.randomBytes(12);
      const cipher = crypto.createCipheriv('aes-256-gcm', key, nonce);
      const all = Buffer.concat([nonce, cipher.update(text), cipher.final(), cipher.getAuthTag()]);
      return { combined: async () => all.toString('base64') };
    },
    aesDecryptAsync: async (sealed: Buffer, key: Uint8Array) => {
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, sealed.subarray(0, 12));
      decipher.setAuthTag(sealed.subarray(-16));
      return new Uint8Array(Buffer.concat([decipher.update(sealed.subarray(12, -16)), decipher.final()]));
    },
  };
});

jest.mock('../../modules/password-key', () => {
  const crypto = jest.requireActual<typeof import('node:crypto')>('node:crypto');
  return {
    __esModule: true,
    default: { derive: async (password: Uint8Array, salt: Uint8Array, n: number) => new Uint8Array(crypto.pbkdf2Sync(password, salt, n, 32, 'sha256')) },
  };
});

const data = { platforms: [], entries: [], expenses: [], recurring: [], settings: {} };

describe('parseBackup', () => {
  it('accepts a backup written by the app', () => {
    expect(parseBackup(JSON.stringify({ app: 'paket-basi', version: 1, exportedAt: 'x', data }))).toEqual(data);
  });

  it.each([
    ['another app', { app: 'baska', version: 1, data }],
    ['a locked file read without its password', { app: 'paket-basi', version: 2, data }],
    ['missing rows', { app: 'paket-basi', version: 1, data: { platforms: [] } }],
  ])('rejects %s', (_, json) => {
    expect(() => parseBackup(JSON.stringify(json))).toThrow('bu uygulamanın yedeği değil');
  });

  it('opens a backup made while the app was called Kurye Defteri', () => {
    expect(parseBackup(JSON.stringify({ app: 'kurye-defteri', version: 1, exportedAt: 'x', data }))).toEqual(data);
    expect(isLocked(JSON.stringify({ app: 'kurye-defteri', version: 2, locked: {} }))).toBe(true);
  });

  it('restores a backup written before district and shift start existed', () => {
    const old = {
      platforms: [{ id: 1, name: 'Getir', color: '#000', active: true }],
      entries: [{ id: 4, day: '2026-12-01', platformId: 1, minutes: 480, packages: 30, gross: 250000, tips: 0, km: 95, note: null, source: 'elle' }],
      expenses: [{ id: 2, day: '2026-12-01', type: 'yakit', amount: 40000, liters: 8, note: null, source: 'foto' }],
    };
    const restored = parseBackup(JSON.stringify({ app: 'paket-basi', version: 1, data: old }));
    expect(restored.entries).toEqual([{ ...old.entries[0], area: null, startMinute: null }]);
    expect(restored.expenses).toEqual(old.expenses);
    expect(restored.recurring).toEqual([]);
    expect(restored.settings).toEqual({});
  });

  it('keeps district and shift start from a new backup', () => {
    const entry = { id: 4, day: '2026-12-01', platformId: 1, minutes: 480, packages: 30, gross: 250000, tips: 0, km: null, area: 'Kadıköy', startMinute: 1110, note: null, source: 'elle' };
    const restored = parseBackup(JSON.stringify({ app: 'paket-basi', version: 1, data: { ...data, entries: [entry] } }));
    expect(restored.entries).toEqual([entry]);
  });

  it('says so when the file comes from a newer version of the app', () => {
    expect(() => parseBackup(JSON.stringify({ app: 'paket-basi', version: 3, data }))).toThrow('daha yeni bir sürümüyle');
  });

  it('rejects a file that is not JSON', () => {
    expect(() => parseBackup('merhaba')).toThrow('bu uygulamanın yedeği değil');
  });
});

describe('a backup locked with a password', () => {
  const plain = JSON.stringify({ app: 'paket-basi', version: 1, data: { ...data, settings: { ilce: 'Kuşadası' } } });
  const lock = async (password: string) => JSON.stringify({ app: 'paket-basi', version: 2, locked: await lockText(plain, password) });

  it('opens with its password and holds nothing readable', async () => {
    const file = await lock('şifre 123');
    expect(isLocked(file)).toBe(true);
    expect(file).not.toContain('settings');
    await expect(openBackup(file, 'şifre 123')).resolves.toMatchObject({ settings: { ilce: 'Kuşadası' } });
  });

  it('refuses a wrong password and a changed file', async () => {
    const file = await lock('dogru-parola');
    await expect(openBackup(file, 'yanlis-parola')).rejects.toThrow('Parola yanlış');
    const json = JSON.parse(file);
    json.locked.text = json.locked.text.replace(/^./, (b: string) => (b === 'A' ? 'B' : 'A'));
    await expect(openBackup(JSON.stringify(json), 'dogru-parola')).rejects.toThrow('Parola yanlış');
  });

  it('opens the older, unlocked file without a password', async () => {
    expect(isLocked(plain)).toBe(false);
    await expect(openBackup(plain, '')).resolves.toMatchObject({ settings: { ilce: 'Kuşadası' } });
  });
});
