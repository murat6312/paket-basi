import type { OcrResult } from './parse';
import { scanPhoto } from './statement';

function ocr(rows: string[][]): OcrResult {
  const lines = rows.flatMap((items, r) => items.map((text, i) => ({ text, x: 20 + i * 400, y: 40 + r * 60, w: 300, h: 32 })));
  return { width: 1080, height: 2400, lines };
}

const TODAY = '2026-12-10';

describe('bank statements', () => {
  it('reads a list with day headers and signed amounts', () => {
    const r = scanPhoto(
      ocr([
        ['Hesap Hareketleri'],
        ['10 Aralık 2026'],
        ['TRENDYOL GO HAKEDIS ODEMESI', '+12.450,00 TL'],
        ['OPET ISTANBUL KADIKOY', '-850,00 TL'],
        ['MIGROS SANAL MARKET', '-342,50 TL'],
        ['9 Aralık 2026'],
        ['GETIR PERAKENDE LOJISTIK', '+3.200,00 TL'],
        ['SHELL ATASEHIR', '-600,00 TL'],
      ]),
      TODAY,
    );
    expect(r.kind).toBe('ekstre');
    expect(r.skipped).toBe(1); // the grocery purchase
    expect(r.drafts).toEqual([
      { kind: 'gelir', day: '2026-12-10', platform: 'Trendyol Go', gross: 1245000, tips: null, packages: null, minutes: null, payout: true },
      { kind: 'masraf', day: '2026-12-10', type: 'yakit', amount: 85000, liters: null },
      { kind: 'gelir', day: '2026-12-09', platform: 'Getir', gross: 320000, tips: null, packages: null, minutes: null, payout: true },
      { kind: 'masraf', day: '2026-12-09', type: 'yakit', amount: 60000, liters: null },
    ]);
  });

  it('ignores the balance column and takes dates printed under each row', () => {
    const r = scanPhoto(
      ocr([
        ['Son İşlemler'],
        ['Gelen EFT YEMEK SEPETI ELEKTRONIK', '4.250,75 TL', 'Bakiye 12.500,00 TL'],
        ['08.12.2026 10:15'],
        ['Kartlı harcama PETROL OFISI', '500,00 TL', 'Bakiye 8.249,25 TL'],
        ['07.12.2026 19:02'],
        ['Giden havale AHMET YILMAZ', '1.000,00 TL', 'Bakiye 8.749,25 TL'],
        ['06.12.2026 12:00'],
        ['Kartlı harcama MOTO SERVIS ZINCIR', '1.500,00 TL', 'Bakiye 9.749,25 TL'],
        ['05.12.2026 09:30'],
      ]),
      TODAY,
    );
    expect(r.kind).toBe('ekstre');
    expect(r.skipped).toBe(1);
    expect(r.drafts).toEqual([
      { kind: 'gelir', day: '2026-12-08', platform: 'Yemeksepeti', gross: 425075, tips: null, packages: null, minutes: null, payout: true },
      { kind: 'masraf', day: '2026-12-07', type: 'yakit', amount: 50000, liters: null },
      { kind: 'masraf', day: '2026-12-05', type: 'bakim', amount: 150000, liters: null },
    ]);
  });

  it('reads a wallet app with "Bugün" and "Dün" headers', () => {
    const r = scanPhoto(
      ocr([
        ['Bugün'],
        ['Banabi kurye hakediş', '+₺1.250,00'],
        ['Dün'],
        ['Aytemiz akaryakıt', '−₺180,00'],
        ['SGK Bağ-Kur prim ödemesi', '−₺9.000,00'],
      ]),
      TODAY,
    );
    expect(r.drafts).toEqual([
      { kind: 'gelir', day: '2026-12-10', platform: 'Banabikurye', gross: 125000, tips: null, packages: null, minutes: null, payout: true },
      { kind: 'masraf', day: '2026-12-09', type: 'yakit', amount: 18000, liters: null },
    ]);
    expect(r.skipped).toBe(1); // Bağ-Kur is a monthly fixed cost, entered once elsewhere
  });

  it('does not count a food order paid to a platform as income', () => {
    const r = scanPhoto(ocr([['Hesap Hareketleri'], ['GETIR SIPARIS', '-245,90 TL'], ['TRENDYOL GO HAKEDIS', '+2.000,00 TL']]), TODAY);
    expect(r.drafts).toHaveLength(1);
    expect(r.drafts[0]).toMatchObject({ kind: 'gelir', gross: 200000 });
  });

  it('puts "10 Ara" seen in early January into the previous year', () => {
    const r = scanPhoto(ocr([['10 Ara'], ['TRENDYOL HAKEDIS', '+1.000,00 TL'], ['SHELL', '-200,00 TL']]), '2027-01-03');
    expect(r.drafts[0].day).toBe('2026-12-10');
  });
});

describe('not a statement', () => {
  it('keeps an earnings screen as a single draft', () => {
    const r = scanPhoto(
      ocr([
        ['Trendyol Go'],
        ['Teslimat ücreti', '₺2.100,00'],
        ['Bonus', '₺350,00'],
        ['Bahşiş', '₺120,00'],
        ['Toplam Kazanç', '₺2.570,00'],
      ]),
      TODAY,
    );
    expect(r.kind).toBe('tek');
    expect(r.drafts).toHaveLength(1);
    expect(r.drafts[0]).toMatchObject({ kind: 'gelir', gross: 245000, tips: 12000 });
  });

  it('keeps a fuel receipt as a single draft', () => {
    const r = scanPhoto(
      ocr([['OPET'], ['FIS NO: 0042'], ['KURSUNSUZ BENZIN 95'], ['TOPKDV', '*66,66'], ['TOPLAM', '*399,97'], ['KREDI KARTI', '*399,97']]),
      TODAY,
    );
    expect(r.kind).toBe('tek');
    expect(r.drafts[0]).toMatchObject({ kind: 'masraf', type: 'yakit', amount: 39997 });
  });
});
