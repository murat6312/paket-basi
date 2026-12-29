// Regression tests on real reader output. The synthetic images in test-fixtures/scans were read by ML Kit on the
// Android emulator (test-fixtures/ocr) and by Apple's Vision on a Mac (test-fixtures/ocr-ios, scripts/read-text-mac.swift).
// Rule changes must keep these results.

import { addPhotos, addScan, EMPTY_BATCH } from './batch';
import { batchFlags, compareWeek, fromForm } from './draft';
import type { OcrResult } from './parse';
import { scanPhoto } from './statement';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const fixture = (name: string, folder = 'ocr'): OcrResult => require(`../../../test-fixtures/${folder}/${name}.json`);
const TODAY = '2026-12-10';
const income = { tips: null, packages: null, minutes: null, payout: true } as const;

describe.each(['ocr', 'ocr-ios', 'ocr-web'])('%s', (folder) => it.each([
  [
    'kazanc-1',
    [{ kind: 'gelir', day: '2026-12-09', platform: 'Trendyol Go', gross: 245000, tips: 12000, packages: 38, minutes: 555 }],
  ],
  [
    'kazanc-2',
    [{ kind: 'gelir', day: '2026-12-10', platform: 'Yemeksepeti', gross: 184075, tips: 6000, packages: 27, minutes: 450 }],
  ],
  ['fis-yakit', [{ kind: 'masraf', day: '2026-12-09', type: 'yakit', amount: 39997, liters: 7.812 }]],
  ['fis-servis', [{ kind: 'masraf', day: '2026-12-05', type: 'bakim', amount: 150000, liters: null }]],
  [
    'banka-1',
    [
      { kind: 'gelir', day: '2026-12-10', platform: 'Trendyol Go', gross: 1245000, ...income },
      { kind: 'masraf', day: '2026-12-10', type: 'yakit', amount: 85000, liters: null },
      { kind: 'gelir', day: '2026-12-09', platform: 'Getir', gross: 320000, ...income },
      { kind: 'masraf', day: '2026-12-09', type: 'yakit', amount: 60000, liters: null },
    ],
  ],
  [
    'banka-2',
    [
      { kind: 'gelir', day: '2026-12-08', platform: 'Yemeksepeti', gross: 425075, ...income },
      { kind: 'masraf', day: '2026-12-07', type: 'yakit', amount: 50000, liters: null },
      { kind: 'masraf', day: '2026-12-05', type: 'bakim', amount: 150000, liters: null },
    ],
  ],
])('%s', (name, expected) => {
  expect(scanPhoto(fixture(name, folder), TODAY).drafts).toEqual(expected);
}));

// Photos of a courier's phone (Yemeksepeti's courier app, December 2026), taken at an angle through a cracked screen.
// Amounts and the district were replaced after reading; positions, tilt and misread letters are as the phone gave them.
describe('photos of the courier app', () => {
  const NOW = '2026-12-23';
  const day = (d: string, gross: number, packages: number, more = {}) => ({
    kind: 'gelir',
    day: d,
    platform: 'Yemeksepeti',
    gross,
    tips: null,
    packages,
    minutes: null,
    ...more,
  });

  it('payments list: one income per day, the hourly average is not a day', () => {
    expect(scanPhoto(fixture('ys-odemeler-1'), NOW)).toMatchObject({
      kind: 'odemeler',
      // "16 sipariş" lost its first digit in the crack; the week's total points it out (next test).
      drafts: [day('2026-12-15', 101240, 6), day('2026-12-14', 125010, 20), day('2026-12-13', 61235, 6)],
      message: '14 Ara haftasının toplamıyla tutuyor: 2.262,50 TL.',
    });
  });

  it('payments list scrolled down: cut-off rows are left out, "oAra Per" is 10 December', () => {
    expect(scanPhoto(fixture('ys-odemeler-2'), NOW).drafts).toEqual([
      day('2026-12-13', 61235, 6),
      day('2026-12-11', 128764, 19),
      day('2026-12-10', 147620, 20, { dayGuessed: true }),
      day('2026-12-09', 94875, 15),
    ]);
  });

  it('week total and shift history', () => {
    expect(scanPhoto(fixture('ys-hafta'), NOW).drafts).toEqual([
      day('2026-12-20', 223250, 36, { tips: 3000, minutes: 742, week: { start: '2026-12-14', end: '2026-12-20' } }),
    ]);
    expect(scanPhoto(fixture('ys-slot-gecmisi'), NOW)).toMatchObject({
      kind: 'slotlar',
      drafts: [],
      hours: [{ day: '2026-12-14', platform: 'Yemeksepeti', minutes: 405, startMinute: 1046, area: 'Kadikoy' }],
    });
    expect(scanPhoto(fixture('ys-musait-slotlar'), NOW)).toMatchObject({ kind: 'bilgi', drafts: [] });
  });

  it('together they make five days, one with its hours, and show the misread package count', () => {
    const data = { platforms: [{ id: 2, name: 'Yemeksepeti', color: '#000', active: true }], entries: [], expenses: [], recurring: [], settings: {} };
    const names = ['ys-odemeler-1', 'ys-odemeler-2', 'ys-hafta', 'ys-slot-gecmisi', 'ys-musait-slotlar'];
    const batch = names.reduce((b, n) => addScan(b, n, scanPhoto(fixture(n), NOW), data, 2, null), addPhotos(EMPTY_BATCH, names));
    const forms = batch.cards.map((c) => c.form);
    expect(forms.map((f) => `${f.day} ${f.gross} ${f.packages} ${f.hours}`)).toEqual([
      '2026-12-15 1012,40 6 ',
      '2026-12-14 1250,10 20 6:45',
      '2026-12-13 612,35 6 ',
      '2026-12-11 1287,64 19 ',
      '2026-12-10 1476,20 20 ',
      '2026-12-09 948,75 15 ',
      '2026-12-20 2232,50 36 12,37',
    ]);
    expect(compareWeek(forms[6], forms, data)?.text).toContain('haftada 36, günlerde 26');
    expect(batchFlags(forms.map(fromForm), data).map((x) => x.overlap)).toEqual([false, false, false, false, false, false, true]);
  });
});

// Clean look-alikes of the courier screens, and samples turned by 1.5 to 3.5 degrees like a photo taken by hand.
// Vision calls many tilted lines level; the reader works the tilt out from the characters (TextLines.swift).
describe('read by the iPhone', () => {
  const NOW = '2026-12-23';
  const read = (name: string, now = NOW) => scanPhoto(fixture(name, 'ocr-ios'), now);
  const brief = (name: string) => read(name).drafts.map((d) => (d.kind === 'gelir' ? `${d.day} ${d.gross} ${d.packages}` : d.kind));

  it('courier screens: payments, week total, shifts', () => {
    expect(brief('ys-odemeler-1')).toEqual(['2026-12-15 101240 16', '2026-12-14 125010 20', '2026-12-13 61235 6']);
    expect(read('ys-odemeler-1').message).toBe('14 Ara haftasının toplamıyla tutuyor: 2.262,50 TL.');
    expect(brief('ys-odemeler-2')).toEqual(['2026-12-13 61235 6', '2026-12-11 128764 19', '2026-12-10 147620 20', '2026-12-09 94875 15']);
    expect(read('ys-hafta').drafts).toMatchObject([{ gross: 223250, tips: 3000, packages: 36, minutes: 742, week: { start: '2026-12-14', end: '2026-12-20' } }]);
    expect(read('ys-slot-gecmisi')).toMatchObject({ kind: 'slotlar', hours: [{ day: '2026-12-14', minutes: 405, startMinute: 1046, area: 'Kadikoy' }] });
    expect(read('ys-musait-slotlar')).toMatchObject({ kind: 'bilgi', drafts: [] });
  });

  it.each([
    ['egik-fis-yakit', { kind: 'masraf', day: '2026-12-09', type: 'yakit', amount: 39997, liters: 7.812 }],
    ['egik-magaza-yakit', { kind: 'masraf', day: '2026-12-23', type: 'yakit', amount: 36585, liters: 6.75 }],
    ['egik-kazanc-2', { kind: 'gelir', platform: 'Yemeksepeti', gross: 184075, tips: 6000, packages: 27, minutes: 450 }],
    ['egik-magaza-kazanc', { kind: 'gelir', day: '2026-12-23', gross: 234000, tips: 8000, packages: 25, minutes: 510 }],
  ])('tilted: %s', (name, expected) => {
    expect(read(name).drafts).toMatchObject([expected]);
  });

  it('a tilted bank statement reads like the straight one', () => {
    expect(read('egik-banka-2', TODAY).drafts).toEqual(read('banka-2', TODAY).drafts);
  });
});
