// Regression tests on real ML Kit output: the synthetic images in test-fixtures/scans were read on the
// Android emulator and the raw OCR saved to test-fixtures/ocr. Rule changes must keep these results.

import type { OcrResult } from './parse';
import { scanPhoto } from './statement';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const fixture = (name: string): OcrResult => require(`../../../test-fixtures/ocr/${name}.json`);
const TODAY = '2026-12-10';
const income = { tips: null, packages: null, minutes: null, payout: true } as const;

it.each([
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
  expect(scanPhoto(fixture(name), TODAY).drafts).toEqual(expected);
});
