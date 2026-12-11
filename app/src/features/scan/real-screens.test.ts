// Local-only check on real screens: ML Kit output of 133 bank and wallet apps' Play Store screenshots
// (dashboards, cards, investments). Only Param's "Son Hareketler" screen is a real transaction list.
// The images belong to the banks, so the data stays out of git (test-fixtures/real/); without it, the test is skipped.
import type { OcrResult } from './parse';
import { scanPhoto } from './statement';

function load(): Record<string, OcrResult> | null {
  try {
    return require('../../../test-fixtures/real/bank-store-ocr.json');
  } catch {
    return null;
  }
}

const screens = load();

const LIST = 'tr.com.param.android__05.img';

(screens ? it : it.skip)('reads the real transaction list: meal paid by card, date under the row, ₺ read as "E"', () => {
  expect(scanPhoto(screens![LIST], '2026-12-10')).toMatchObject({
    kind: 'ekstre',
    drafts: [{ kind: 'masraf', day: '2026-03-21', type: 'yemek', amount: 139400 }],
  });
});

(screens ? it : it.skip)('no unrelated bank screen becomes a card with an amount', () => {
  const others = Object.entries(screens ?? {}).filter(([name]) => name !== LIST);
  const wrong = others.flatMap(([name, ocr]) =>
    scanPhoto(ocr, '2026-12-10')
      .drafts.filter((d) => (d.kind === 'gelir' ? d.gross : d.amount) != null)
      .map((d) => `${name}: ${JSON.stringify(d)}`),
  );
  expect(wrong).toEqual([]);
});

(screens ? it : it.skip)('no bank screen becomes an income card, not even one without an amount ("işlemlerimden getir")', () => {
  const others = Object.entries(screens ?? {}).filter(([name]) => name !== LIST);
  const income = others.flatMap(([name, ocr]) => scanPhoto(ocr, '2026-12-10').drafts.filter((d) => d.kind === 'gelir').map(() => name));
  expect(income).toEqual([]);
});
