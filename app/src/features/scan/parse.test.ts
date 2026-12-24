import { amountBox, amountsIn, findPlatform, fold, type OcrResult, parseScan, takenAt } from './parse';

/** Synthetic OCR output: one array per visual row; items are spaced left to right. */
function ocr(rows: string[][]): OcrResult {
  const lines = rows.flatMap((items, r) =>
    items.map((text, i) => ({ text, x: 20 + i * 400, y: 40 + r * 60, w: 300, h: 32 })),
  );
  return { width: 1080, height: 2400, lines };
}

const TODAY = '2026-12-10';

describe('amountsIn', () => {
  it.each([
    ['TOPLAM *1.234,56', [123456]],
    ['Kazanç ₺2.450,00', [245000]],
    ['Bahşiş 85,50 TL', [8550]],
    ['1.250 TL', [125000]],
    ['₺300', [30000]],
    ['Tarih 10.12.2026 14:22', []],
    ['42 sipariş', []],
    ['1 234,50', [123450]],
  ])('%s', (text, expected) => {
    expect(amountsIn(text)).toEqual(expected);
  });

  it('takes $ and € for a lira sign: the iPhone reads ₺ that way', () => {
    expect(amountsIn('Bahşiş $120')).toEqual([12000]);
    expect(amountsIn('€1.476,20')).toEqual([147620]);
  });
});

describe('fold', () => {
  it('folds Turkish letters and case', () => {
    expect(fold('KAZANÇ Bahşiş İŞLEM TOPLAMI')).toBe('kazanc bahsis islem toplami');
  });
});

describe('earnings screenshots', () => {
  // ML Kit read "₺80,00" as "680,00" on the emulator (2026-12-23).
  it.each([
    ['the tip', '₺2.340,00', '680,00', '₺2.420,00'],
    ['the total', '₺2.340,00', '₺80,00', '62.420,00'],
  ])('uses the total to spot a lira sign read as a digit in %s', (_, fee, tip, total) => {
    const d = parseScan(ocr([['Günlük Kazanç'], ['Teslimat ücreti', fee], ['Bahşiş', tip], ['Toplam Kazanç', total]]), TODAY);
    expect(d).toMatchObject({ kind: 'gelir', gross: 234000, tips: 8000 });
  });

  it('leaves the figures alone when the parts do not explain the total', () => {
    const d = parseScan(ocr([['Günlük Kazanç'], ['Bahşiş', '680,00'], ['Toplam Kazanç', '₺2.420,00']]), TODAY);
    expect(d).toMatchObject({ gross: 242000, tips: 68000 });
  });

  it('reads a daily summary with label and value on the same row', () => {
    const d = parseScan(
      ocr([
        ['Trendyol Go'],
        ['Günlük Kazanç Özeti'],
        ['10 Aralık 2026'],
        ['Teslimat ücreti', '₺2.100,00'],
        ['Bonus', '₺350,00'],
        ['Bahşiş', '₺120,00'],
        ['Toplam Kazanç', '₺2.570,00'],
        ['Tamamlanan sipariş', '38'],
        ['Çalışma süresi', '9 sa 15 dk'],
      ]),
      TODAY,
    );
    expect(d).toEqual({
      kind: 'gelir',
      day: '2026-12-10',
      platform: 'Trendyol Go',
      gross: 245000, // total minus the tip, because the parts add up to the total
      tips: 12000,
      packages: 38,
      minutes: 555,
    });
  });

  it('reads values printed under their labels and OCR without Turkish letters', () => {
    const d = parseScan(
      ocr([['YEMEKSEPETI KURYE'], ['Kazanc'], ['1.840,75 TL'], ['Bahsis'], ['60,00 TL'], ['Siparis sayisi: 27'], ['Cevrimici 7:30']]),
      TODAY,
    );
    expect(d).toMatchObject({ kind: 'gelir', platform: 'Yemeksepeti', gross: 184075, tips: 6000, packages: 27, minutes: 450 });
  });

  it('keeps the total when the tip is not part of it', () => {
    const d = parseScan(ocr([['Getir'], ['Toplam kazanç', '1.500,00 ₺'], ['Bahşiş', '50,00 ₺']]), TODAY);
    expect(d).toMatchObject({ kind: 'gelir', platform: 'Getir', gross: 150000, tips: 5000 });
  });

  it('falls back to the photo day and leaves unknown fields empty', () => {
    const d = parseScan(ocr([['Hakediş', '₺980,00'], ['Paket', '12']]), '2026-12-08');
    expect(d).toEqual({ kind: 'gelir', day: '2026-12-08', platform: null, gross: 98000, tips: null, packages: 12, minutes: null });
  });

  it('does not read a date on a shift row as hours', () => {
    const d = parseScan(ocr([['Yemeksepeti Kurye'], ['10.12.2026 vardiya özeti'], ['Kazanç', '1.840,75 TL'], ['Çevrimiçi süre 7:30']]), TODAY);
    expect(d).toMatchObject({ day: '2026-12-10', minutes: 450 });
  });

  it('reads decimal hours', () => {
    const d = parseScan(ocr([['Kazanç', '₺1.000'], ['Aktif süre', '8,5 saat']]), TODAY);
    expect(d).toMatchObject({ minutes: 510 });
  });
});

describe('receipts', () => {
  it.each(['LT', 'LI', 'IT'])('reads a fuel receipt: total, liters ("%s"), date and type', (unit) => {
    const d = parseScan(
      ocr([
        ['OPET'],
        ['ABC PETROL LTD. STI.'],
        ['VERGI DAIRESI: KADIKOY VKN 1234567890'],
        ['TARIH: 09.12.2026', 'SAAT: 18:42'],
        ['FIS NO: 0042'],
        ['KURSUNSUZ BENZIN 95'],
        [`7,812 ${unit} X 51,20`],
        ['TOPKDV', '*66,66'],
        ['TOPLAM', '*399,97'],
        ['KREDI KARTI', '*399,97'],
      ]),
      TODAY,
    );
    expect(d).toEqual({ kind: 'masraf', day: '2026-12-09', type: 'yakit', amount: 39997, liters: 7.812 });
  });

  it('reads a service receipt as maintenance', () => {
    const d = parseScan(
      ocr([['MOTO SERVIS'], ['Tarih 05/12/2026'], ['ZINCIR DISLI SETI', '1.200,00'], ['ISCILIK', '300,00'], ['KDV', '250,00'], ['TOPLAM', '1.500,00']]),
      TODAY,
    );
    expect(d).toMatchObject({ kind: 'masraf', type: 'bakim', amount: 150000, day: '2026-12-05', liters: null });
  });

  it('takes the amount under a TOPLAM label', () => {
    const d = parseScan(ocr([['SHELL'], ['FIS NO 12'], ['TOPLAM'], ['*250,00']]), TODAY);
    expect(d).toMatchObject({ kind: 'masraf', type: 'yakit', amount: 25000 });
  });

  it('marks an unclear photo as unknown without guessing an amount', () => {
    const d = parseScan(ocr([['Bir şey'], ['45,00'], ['120,00']]), TODAY);
    expect(d).toEqual({ kind: 'bilinmiyor', day: TODAY, amount: null });
  });
});

// Shapes seen on real bank and wallet store screenshots (2026-12-11), which once became bogus cards.
describe('unrelated bank screens', () => {
  it.each([
    ['a bill-payment menu ("GSM TL/Paket")', [['Faturalarını Kolayca'], ['GSM TL/Paket', 'Öde'], ['Ödemeler'], ['Toplam', '2.781,00']]],
    ['a cashback screen ("toplam kazancın")', [['Papara Card'], ['Cashback'], ['Bu ay kazandığın', '₺50,00'], ['Bugüne dek toplam kazancın:', '₺3.450,00'], ['Yeme & içme', '%5']]],
    ['an insurance reminder', [['Araç Giderlerim'], ['Zorunlu trafik sigortası bitiş tarihin yaklaşıyor.'], ['Tutar', '10.000,00 TL']]],
    ['a loan offer mentioning insurance', [['Kredi tutarı'], ['Kredinizi hayat sigortalı olarak kullanırsanız'], ['Aylık taksit', '4,19']]],
    ['a portfolio', [['Portföyüm'], ['134.030,69 TL'], ['Yatırım Fonları', '109.937,86 TL']]],
  ])('%s gives no amount', (_, rows) => {
    expect(parseScan(ocr(rows), TODAY)).toEqual({ kind: 'bilinmiyor', day: TODAY, amount: null });
  });
});

describe('screens that only mention earnings', () => {
  it('gives no income card for "kazanç" without a platform or an amount', () => {
    const rows = [['Kampanyalar'], ['Arkadaşını getir, kazanç sağla'], ['Detaylar']];
    expect(parseScan(ocr(rows), TODAY)).toEqual({ kind: 'bilinmiyor', day: TODAY, amount: null });
  });

  it('keeps a named platform screen without a total as income with no amount, for the card to flag', () => {
    expect(parseScan(ocr([['Trendyol Go'], ['Kazançlarım'], ['Henüz kazanç yok']]), TODAY)).toMatchObject({ kind: 'gelir', platform: 'Trendyol Go', gross: null });
  });
});

describe('findPlatform', () => {
  it.each([
    ['İşlemlerimden getir', null],
    ['İşlemlerimden Getir', null],
    ['Para getir', null],
    ['Getiri oranı %45', null],
    ['Getir', 'Getir'],
    ['getir', 'Getir'],
    ['GETİR PERAKENDE LOJ', 'Getir'],
    ['GETIR PERAKENDE', 'Getir'],
    ['Getir kurye kazancı', 'Getir'],
    ['YEMEK SEPETI ELEKTRONIK', 'Yemeksepeti'],
    ['Trendyol Go', 'Trendyol Go'],
  ])('%s → %p', (text, expected) => {
    expect(findPlatform(text)).toBe(expected);
  });
});

describe('row grouping', () => {
  it('joins a label and a value that are slightly offset vertically', () => {
    const d = parseScan(
      {
        width: 1080,
        height: 2400,
        lines: [
          { text: 'Getir', x: 20, y: 40, w: 200, h: 40 },
          { text: 'Toplam kazanç', x: 20, y: 200, w: 300, h: 40 },
          { text: '₺1.234,00', x: 700, y: 208, w: 250, h: 44 },
          { text: 'Bahşiş', x: 20, y: 300, w: 300, h: 40 },
          { text: '₺10,00', x: 700, y: 296, w: 250, h: 40 },
        ],
      },
      TODAY,
    );
    expect(d).toMatchObject({ gross: 123400, tips: 1000 });
  });
});

describe('the day on the photo', () => {
  const earnings = (when: string, photoDay: string) => parseScan(ocr([['Trendyol Go'], [when], ['Toplam Kazanç', '₺2.450,00']]), photoDay).day;

  it('puts a date without a year in the year before when it would lie ahead', () => {
    expect(earnings('31 Aralık', '2027-01-01')).toBe('2026-12-31');
    expect(earnings('31 Aralık Perşembe', '2027-01-03')).toBe('2026-12-31');
    expect(earnings('31 Aralık', '2026-12-31')).toBe('2026-12-31');
    expect(earnings('2 Ocak', '2027-01-03')).toBe('2027-01-02');
  });

  it('does not take a date after the photo, such as the end of a policy', () => {
    expect(earnings('Bitiş 10.12.2027', '2026-12-10')).toBe('2026-12-10');
    expect(earnings('10 Aralık 2027', '2026-12-10')).toBe('2026-12-10');
  });
});

describe('amountBox', () => {
  const photo = { width: 1080, height: 2400, lines: [{ text: 'Toplam Kazanç', x: 60, y: 500, w: 300, h: 40 }, { text: '₺1.850,00', x: 800, y: 500, w: 220, h: 40 }] };

  it('finds the printed amount, with room around it and inside the photo', () => {
    expect(amountBox(photo, [185000])).toEqual({ x: 520, y: 480, w: 560, h: 80 });
  });

  it('takes the first amount of the list that is printed, wherever the others stand', () => {
    const lines = [{ text: '₺1.800,00', x: 800, y: 300, w: 220, h: 40 }, ...photo.lines];
    expect(amountBox({ ...photo, lines }, [185000, 180000])).toEqual({ x: 520, y: 480, w: 560, h: 80 });
    expect(amountBox({ ...photo, lines }, [999900, 180000])).toEqual({ x: 520, y: 280, w: 560, h: 80 });
  });

  it('is null when the amount stands nowhere as such', () => {
    expect(amountBox(photo, [1850000])).toBeNull();
    expect(amountBox(photo, [])).toBeNull();
  });
});

describe('takenAt', () => {
  it('reads the day and time from a screenshot name or the camera', () => {
    expect(takenAt('Screenshot_20261210-153012.png', null)).toEqual(new Date(2026, 11, 10, 15, 30));
    expect(takenAt('Screenshot_2026-12-10-01-30-12-123_com.app.jpg', null)).toEqual(new Date(2026, 11, 10, 1, 30));
    expect(takenAt('foto.jpg', '2026:12:09 21:05:00')).toEqual(new Date(2026, 11, 9, 21, 5));
  });

  it('takes noon when only the day is known, and nothing from other names', () => {
    expect(takenAt('IMG-20261210-WA0012.jpg', null)).toEqual(new Date(2026, 11, 10, 12, 0));
    expect(takenAt('IMG_0042.HEIC', null)).toBeNull();
    expect(takenAt(null, undefined)).toBeNull();
    expect(takenAt('20261399.png', null)).toBeNull();
  });
});

describe('a photo taken after midnight', () => {
  const night = (rows: string[][]) => parseScan(ocr(rows), '2026-12-26', '2026-12-25').day;

  it('belongs to the evening before, unless a date is written on it', () => {
    expect(night([['Trendyol Go'], ['Toplam Kazanç', '₺2.450,00']])).toBe('2026-12-25');
    expect(night([['Trendyol Go'], ['26 Aralık'], ['Toplam Kazanç', '₺2.450,00']])).toBe('2026-12-26');
  });
});
