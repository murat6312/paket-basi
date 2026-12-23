import type { LedgerData } from '../ledger/db';
import { batchFlags, fromForm, isDuplicate, matchPlatform, overlapsPayout, readForm, toForm, unusual } from './draft';

const data: LedgerData = {
  platforms: [
    { id: 1, name: 'Trendyol Go', color: '#000', active: true },
    { id: 2, name: 'Yemeksepeti', color: '#000', active: true },
    { id: 5, name: 'Diğer', color: '#000', active: true },
  ],
  entries: [
    { id: 9, day: '2026-12-10', platformId: 1, minutes: 60, packages: 1, gross: 245000, tips: 0, km: null, area: 'Kadıköy', startMinute: null, note: null, source: 'foto' },
  ],
  expenses: [{ id: 3, day: '2026-12-09', type: 'yakit', amount: 39997, liters: 7.8, note: null, source: 'foto' }],
  recurring: [],
  settings: {},
};

describe('matchPlatform', () => {
  it('matches by first word, ignoring case and Turkish letters', () => {
    expect(matchPlatform('Trendyol Go', data.platforms)).toBe(1);
    expect(matchPlatform('YEMEKSEPETI', data.platforms)).toBe(2);
    expect(matchPlatform('Getir', data.platforms)).toBeNull();
    expect(matchPlatform(null, data.platforms)).toBeNull();
  });
});

describe('draft form round trip', () => {
  it('turns an income draft into a work entry', () => {
    const form = toForm(
      { kind: 'gelir', day: '2026-12-11', platform: 'Yemeksepeti', gross: 184075, tips: 6000, packages: 27, minutes: 450 },
      data,
      5,
    );
    expect(form).toMatchObject({ kind: 'gelir', platformId: 2, gross: '1840,75', tips: '60', packages: '27', hours: '7,5' });
    expect(fromForm(form)).toEqual({
      kind: 'gelir',
      entry: {
        day: '2026-12-11',
        platformId: 2,
        gross: 184075,
        tips: 6000,
        packages: 27,
        minutes: 450,
        km: null,
        area: null,
        startMinute: null,
        note: null,
        source: 'foto',
      },
    });
  });

  it('starts an income card from the last district, and saves what the courier leaves there', () => {
    const draft = { kind: 'gelir' as const, day: '2026-12-11', platform: null, gross: 1000, tips: null, packages: null, minutes: null };
    const form = toForm(draft, data, 5, 'Kadıköy');
    expect(form.area).toBe('Kadıköy');
    expect(fromForm({ ...form, area: '  Üsküdar ' })).toMatchObject({ entry: { area: 'Üsküdar', startMinute: null } });
    expect(fromForm({ ...form, area: ' ' })).toMatchObject({ entry: { area: null } });
    expect(toForm(draft, data, 5).area).toBe('');
  });

  it('never puts a district on a bank payout, which may cover several', () => {
    const form = toForm({ kind: 'gelir', day: '2026-12-11', platform: null, gross: 1000, tips: null, packages: null, minutes: null, payout: true }, data, 5, 'Kadıköy');
    expect(form.area).toBe('');
    expect(fromForm({ ...form, area: 'Kadıköy' })).toMatchObject({ entry: { area: null } });
  });

  it('uses the default platform when none was read', () => {
    const form = toForm({ kind: 'gelir', day: '2026-12-11', platform: null, gross: 1000, tips: null, packages: null, minutes: null }, data, 5);
    expect(form.platformId).toBe(5);
  });

  it('turns a fuel draft into an expense with liters', () => {
    const form = toForm({ kind: 'masraf', day: '2026-12-09', type: 'yakit', amount: 39997, liters: 7.812 }, data, null);
    expect(fromForm(form)).toEqual({
      kind: 'masraf',
      expense: { day: '2026-12-09', type: 'yakit', amount: 39997, liters: 7.812, note: null, source: 'foto' },
    });
  });

  it('offers an unknown photo as an "other" expense that can be flipped to income', () => {
    const form = toForm({ kind: 'bilinmiyor', day: '2026-12-09', amount: 12000 }, data, 1);
    expect(form).toMatchObject({ kind: 'masraf', type: 'diger', amount: '120', unsure: true });
    const flipped = fromForm({ ...form, kind: 'gelir', gross: form.amount });
    expect(flipped).toMatchObject({ kind: 'gelir', entry: { gross: 12000, platformId: 1 } });
  });

  it('refuses to save without an amount', () => {
    const form = toForm({ kind: 'bilinmiyor', day: '2026-12-09', amount: null }, data, 1);
    expect(fromForm(form)).toBeNull();
  });
});

describe('overlapsPayout', () => {
  const payout = (day: string) =>
    fromForm(toForm({ kind: 'gelir', day, platform: 'Trendyol Go', gross: 1245000, tips: null, packages: null, minutes: null, payout: true }, data, 5))!;

  it('saves a bank payout with its note', () => {
    expect(payout('2026-12-12')).toMatchObject({ kind: 'gelir', entry: { note: 'Banka ödemesi' } });
  });

  it('warns when a payout follows daily entries of the same platform', () => {
    // data has a daily Trendyol Go entry on 10 Dec.
    expect(overlapsPayout(payout('2026-12-12'), data)).toBe(true);
    expect(overlapsPayout(payout('2026-12-22'), data)).toBe(false);
  });

  it('warns when a daily entry falls in the week a payout already covers', () => {
    const withPayout: LedgerData = { ...data, entries: [{ ...data.entries[0], day: '2026-12-15', note: 'Banka ödemesi' }] };
    const daily = fromForm(toForm({ kind: 'gelir', day: '2026-12-10', platform: 'Trendyol', gross: 1000, tips: null, packages: null, minutes: null }, data, 5))!;
    expect(overlapsPayout(daily, withPayout)).toBe(true);
  });

  it('ignores other platforms and expenses', () => {
    const other = fromForm(toForm({ kind: 'gelir', day: '2026-12-12', platform: 'Yemeksepeti', gross: 1000, tips: null, packages: null, minutes: null, payout: true }, data, 5))!;
    const fuel = fromForm(toForm({ kind: 'masraf', day: '2026-12-12', type: 'yakit', amount: 100, liters: null }, data, null))!;
    expect(overlapsPayout(other, data)).toBe(false);
    expect(overlapsPayout(fuel, data)).toBe(false);
  });
});

describe('isDuplicate', () => {
  it('spots the same screenshot or receipt added twice', () => {
    const income = fromForm(toForm({ kind: 'gelir', day: '2026-12-10', platform: 'Trendyol', gross: 245000, tips: null, packages: null, minutes: null }, data, 5))!;
    const fuel = fromForm(toForm({ kind: 'masraf', day: '2026-12-09', type: 'yakit', amount: 39997, liters: null }, data, null))!;
    const other = fromForm(toForm({ kind: 'masraf', day: '2026-12-09', type: 'yakit', amount: 50000, liters: null }, data, null))!;
    expect(isDuplicate(income, data)).toBe(true);
    expect(isDuplicate(fuel, data)).toBe(true);
    expect(isDuplicate(other, data)).toBe(false);
  });
});

describe('start time and kilometres on a photo card', () => {
  const draft = { kind: 'gelir' as const, day: '2026-12-11', platform: null, gross: 1000, tips: null, packages: null, minutes: 480 };

  it('start empty and are saved like the manual form', () => {
    const form = toForm(draft, data, 5);
    expect(form).toMatchObject({ start: '', km: '', hours: '8' });
    expect(fromForm({ ...form, start: '8:30', km: '1.250' })).toMatchObject({ entry: { startMinute: 510, km: 1250 } });
  });

  it('refuse what cannot be read instead of dropping it', () => {
    const form = toForm(draft, data, 5);
    expect(readForm({ ...form, km: '12km' })).toMatchObject({ ok: false, problem: { title: 'Kilometre okunamadı' } });
    expect(readForm({ ...form, gross: '-500' })).toMatchObject({ ok: false, problem: { title: 'Kazanç eksi olamaz' } });
    expect(fromForm({ ...form, packages: '-3' })).toBeNull();
  });

  it('never puts a start time on a bank payout', () => {
    const form = toForm({ ...draft, payout: true }, data, 5);
    expect(fromForm({ ...form, start: '18:00' })).toMatchObject({ entry: { startMinute: null } });
  });
});

describe('an earnings screen without a readable total', () => {
  it('is marked unsure, and can be saved once an amount is typed', () => {
    const form = toForm({ kind: 'gelir', day: '2026-12-11', platform: 'Yemeksepeti', gross: null, tips: null, packages: null, minutes: null }, data, 5);
    expect(form).toMatchObject({ kind: 'gelir', gross: '', unsure: true });
    expect(fromForm(form)).toBeNull();
    expect(fromForm({ ...form, gross: '1.500' })).toMatchObject({ entry: { gross: 150000 } });
  });
});

describe('batchFlags', () => {
  const income = (day: string, gross: number, payout = false) =>
    fromForm(toForm({ kind: 'gelir', day, platform: 'Yemeksepeti', gross, tips: null, packages: null, minutes: null, payout }, data, 5))!;

  it('flags the second copy of the same image in one batch', () => {
    expect(batchFlags([income('2026-12-11', 184075), income('2026-12-11', 184075)], data)).toEqual([
      { duplicate: false, overlap: false },
      { duplicate: true, overlap: false },
    ]);
  });

  it('flags a daily earning and a payout of the same platform picked together', () => {
    expect(batchFlags([income('2026-12-08', 184075), income('2026-12-12', 950000, true), null], data)).toEqual([
      { duplicate: false, overlap: true },
      { duplicate: false, overlap: true },
      { duplicate: false, overlap: false },
    ]);
  });

  it('keeps the ledger checks', () => {
    const saved = fromForm(toForm({ kind: 'gelir', day: '2026-12-10', platform: 'Trendyol', gross: 245000, tips: null, packages: null, minutes: null }, data, 5))!;
    expect(batchFlags([saved, income('2026-12-11', 1000)], data)).toEqual([
      { duplicate: true, overlap: false },
      { duplicate: false, overlap: false },
    ]);
  });
});

describe('a day that has not come yet', () => {
  const form = toForm({ kind: 'gelir', day: '2027-12-31', platform: null, gross: 100000, tips: null, packages: null, minutes: null }, data, 1);

  it('cannot be saved', () => {
    const read = readForm(form, '2027-01-01');
    expect(read.ok).toBe(false);
    expect(readForm({ ...form, day: '2027-01-01' }, '2027-01-01').ok).toBe(true);
    expect(readForm({ ...form, kind: 'masraf', amount: '50' }, '2027-01-01').ok).toBe(false);
  });
});

describe('a platform that is not in the list', () => {
  const draft = { kind: 'gelir' as const, day: '2026-12-11', platform: 'HepsiJet', gross: 100000, tips: null, packages: null, minutes: null };

  it('is asked about, not saved under another platform', () => {
    const form = toForm(draft, data, 2);
    expect(form).toMatchObject({ platformId: null, missingPlatform: 'HepsiJet' });
    expect(readForm(form).ok).toBe(false);
    expect(fromForm({ ...form, platformId: 5 })).toMatchObject({ entry: { platformId: 5 } });
  });

  it('is not an issue when the photo names no platform', () => {
    expect(toForm({ ...draft, platform: null }, data, 2)).toMatchObject({ platformId: 2, missingPlatform: null });
  });
});

describe('unusual amounts', () => {
  const income = (day: string, tl: number, note: string | null = null) => ({ ...data.entries[0], id: Math.random(), day, gross: tl * 100, tips: 0, note });
  const card = (tl: number, day = '2026-12-20') => fromForm(toForm({ kind: 'gelir', day, platform: 'Trendyol', gross: tl * 100, tips: null, packages: null, minutes: null }, data, 1))!;
  const past: LedgerData = { ...data, entries: [income('2026-12-15', 1700), income('2026-12-16', 2000), income('2026-12-18', 1850)], expenses: [] };

  it('notices a digit too many', () => {
    expect(unusual(card(18500), past, [])).toEqual({ usual: 185000 });
    expect(unusual(card(4600), past, [])).toBeNull(); // a very good day, still under 2.5 times
  });

  it('looks at the last thirty days and at single days only', () => {
    const old: LedgerData = { ...past, entries: [...past.entries.map((e) => ({ ...e, day: '2026-10-01' })), income('2026-12-14', 12000, 'Banka ödemesi')] };
    expect(unusual(card(9000), old, [])).toBeNull();
    expect(unusual(card(18500), old, [])).toEqual({ usual: null }); // nothing to compare with: only the plainly impossible
  });

  it('compares the days of a payments list with each other', () => {
    const empty: LedgerData = { ...data, entries: [], expenses: [] };
    expect(unusual(card(12500), empty, [card(1200, '2026-12-17'), card(1300, '2026-12-18'), card(1100, '2026-12-19')])).toEqual({ usual: 120000 });
  });

  it('checks fuel and meals, not repairs', () => {
    const bill = (type: 'yakit' | 'bakim', tl: number) => fromForm(toForm({ kind: 'masraf', day: '2026-12-20', type, amount: tl * 100, liters: null }, data, null))!;
    expect(unusual(bill('yakit', 3999), past, [])).toEqual({ usual: null });
    expect(unusual(bill('yakit', 400), past, [])).toBeNull();
    expect(unusual(bill('bakim', 9000), past, [])).toBeNull();
  });
});
