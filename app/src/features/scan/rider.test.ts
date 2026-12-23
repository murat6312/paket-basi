import type { LedgerData } from '../ledger/db';
import type { WorkEntry } from '../ledger/types';
import { addPhotos, addScan, EMPTY_BATCH } from './batch';
import { addDailyCards, batchFlags, compareWeek, type DraftForm, fillHours, fromForm, planHours, toForm, withHours } from './draft';
import type { IncomeDraft, OcrLine, OcrResult } from './parse';
import { scanPhoto } from './statement';

/** Lines of a screen as [text, x, y]; `tilt` turns the whole picture like a photo taken at an angle. */
function screen(rows: [string, number, number][], tilt = 0): OcrResult {
  const a = (tilt * Math.PI) / 180;
  const lines: OcrLine[] = rows.map(([text, x, y]) => {
    const w = text.length * 11;
    const h = 26;
    const cx = x + w / 2;
    const cy = y + h / 2;
    const bw = w * Math.cos(a) + h * Math.abs(Math.sin(a));
    const bh = h * Math.cos(a) + w * Math.abs(Math.sin(a));
    return {
      text,
      x: cx * Math.cos(a) - cy * Math.sin(a) - bw / 2,
      y: cx * Math.sin(a) + cy * Math.cos(a) - bh / 2,
      w: bw,
      h: bh,
      angle: tilt,
    };
  });
  return { width: 1200, height: 1600, lines };
}

const PHOTO_DAY = '2026-12-16';

const PAYMENTS: [string, number, number][] = [
  ['Ödemeler', 468, 80],
  ['Hafta 51', 282, 200],
  ['14 Ara Pzt - 20 Ara Paz', 312, 300],
  ['₺2.262,50', 312, 350],
  ['Ortalama saatlik', 315, 420],
  ['Çevrimiçi süre', 600, 420],
  ['kazanç', 315, 450],
  ['₺182,95', 318, 490],
  ['12 saat 22 dk', 600, 490],
  ['15 Ara Sal', 296, 600],
  ['₺1.012,40 >', 800, 600],
  ['16 sipariş tamamlandı', 296, 650],
  ['14 Ara Pzt', 296, 740],
  ['₺1.250,10 >', 800, 740],
  ['20 sipariş tamamlandı', 296, 790],
  ['Geçmiş aktivite', 296, 900],
  ['13 Ara Paz', 296, 1000],
  ['₺612,35 >', 800, 1000],
  ['6 sipariş tamamlandı', 296, 1050],
];

const day = (d: string, gross: number, packages: number | null, more: Partial<IncomeDraft> = {}): IncomeDraft => ({
  kind: 'gelir',
  day: d,
  platform: 'Yemeksepeti',
  gross,
  tips: null,
  packages,
  minutes: null,
  ...more,
});

describe('the payments list', () => {
  it.each([0, -3, 4])('gives one income per day, photographed at %d degrees', (tilt) => {
    const scan = scanPhoto(screen(PAYMENTS, tilt), PHOTO_DAY);
    expect(scan.kind).toBe('odemeler');
    expect(scan.drafts).toEqual([day('2026-12-15', 101240, 16), day('2026-12-14', 125010, 20), day('2026-12-13', 61235, 6)]);
    expect(scan.message).toBe('14 Ara haftasının toplamıyla tutuyor: 2.262,50 TL.');
  });

  it('says so when the days on the screen do not add up to the week', () => {
    const scan = scanPhoto(screen(PAYMENTS.filter(([, , y]) => y !== 740 && y !== 790)), PHOTO_DAY);
    expect(scan.message).toContain('okunan günlerin toplamı 1.012,40 TL');
  });

  it('works out a day whose number is unreadable from its weekday and the day above it', () => {
    const list = screen([
      ['Ödemeler', 468, 80],
      ['11 Ara Cum', 296, 200],
      ['₺1.287,64', 800, 200],
      ['19 sipariş tamamlandı', 296, 250],
      ['oAra Per', 296, 340],
      ['₺1.476,20 >', 800, 340],
      ['20 sipariş tamamlandı', 296, 390],
      ['3 Ara Çar', 296, 480],
      ['₺948,75 >', 800, 480],
      ['15 sipariş tamamlandı', 296, 530],
    ]);
    expect(scanPhoto(list, PHOTO_DAY).drafts).toEqual([
      day('2026-12-11', 128764, 19),
      day('2026-12-10', 147620, 20, { dayGuessed: true }),
      // 3 December 2026 is a Thursday, so the number was misread.
      day('2026-12-09', 94875, 15, { dayGuessed: true }),
    ]);
  });

  it('takes days of last December from a list opened in January', () => {
    const list = screen([
      ['2 Oca Cmt', 296, 200],
      ['₺900,00', 800, 200],
      ['12 sipariş tamamlandı', 296, 250],
      ['31 Ara Per', 296, 340],
      ['₺1.500,00', 800, 340],
      ['22 sipariş tamamlandı', 296, 390],
    ]);
    expect(scanPhoto(list, '2027-01-03').drafts.map((d) => d.day)).toEqual(['2027-01-02', '2026-12-31']);
  });
});

const WEEK: [string, number, number][] = [
  ['Ödemeler', 480, 80],
  ['14 Ara Pzt - 20 Ara Paz', 376, 180],
  ['Hafta 51 2026', 481, 220],
  ['Toplam kazanç', 259, 320],
  ['₺2.262,50', 250, 370],
  ['Ücretler', 257, 480],
  ['₺2.232,50', 700, 480],
  ['Bahşiş', 259, 590],
  ['₺30,00', 707, 590],
  ['Ortalama saatlik', 289, 730],
  ['Çevrimiçi Süre', 591, 730],
  ['kazanç', 284, 770],
  ['₺182,95', 316, 810],
  ['12 saat 22 dk', 595, 810],
  ['Teslimatlar', 334, 990],
  ['36 sipariş tamamlandı', 337, 1040],
];

describe('a week opened from the list', () => {
  it('is read as the total of that week, tips apart', () => {
    expect(scanPhoto(screen(WEEK, -1), PHOTO_DAY).drafts).toEqual([
      day('2026-12-16', 223250, 36, { tips: 3000, minutes: 742, week: { start: '2026-12-14', end: '2026-12-20' } }),
    ]);
  });

  it('is dated to its last day once the week is over', () => {
    expect(scanPhoto(screen(WEEK), '2026-12-23').drafts[0].day).toBe('2026-12-20');
  });

  it('is an ordinary day when a single day is opened', () => {
    const rows = WEEK.map(([text, x, y]): [string, number, number] => [text.startsWith('14 Ara') ? '15 Ara Sal' : text, x, y]);
    expect(scanPhoto(screen(rows), PHOTO_DAY).drafts).toEqual([day('2026-12-15', 223250, 36, { tips: 3000, minutes: 742 })]);
  });
});

const SHIFTS: [string, number, number][] = [
  ['Geçmiş', 521, 40],
  ['SLOTLARIM', 535, 120],
  ['14 Ara - 16 Ara', 318, 200],
  ['Slotlar', 319, 280],
  ['Süre', 511, 280],
  ['4', 324, 310],
  ['12h 23m', 514, 310],
  ['Salı 15/12/2026', 337, 400],
  ['2 Slotlar (5h 38m)', 671, 400],
  ['17:58 - 20:30 (2h', 336, 480],
  ['32m)', 337, 510],
  ['Kadikoy s.p.', 333, 550],
  ['21:00 - 00:06 (3h', 336, 640],
  ['6m)', 337, 670],
  ['Kadikoy s.p.', 333, 710],
  ['Pazartesi 14/12/2026', 337, 800],
  ['2 Slotlar (6h 45m)', 671, 800],
  ['17:26 - 20:49 (3h', 336, 880],
  ['24m)', 337, 910],
  ['XAdikoy s.p.', 333, 950],
  ['21:21 - 01:04 (3h', 336, 1040],
  ['43m)', 337, 1070],
];

describe('the shift history', () => {
  it('gives the hours, start and district of each day', () => {
    const scan = scanPhoto(screen(SHIFTS, -3), PHOTO_DAY);
    expect(scan).toMatchObject({ kind: 'slotlar', drafts: [] });
    expect(scan.hours).toEqual([
      { day: '2026-12-15', platform: 'Yemeksepeti', minutes: 338, startMinute: 1078, area: 'Kadikoy' },
      { day: '2026-12-14', platform: 'Yemeksepeti', minutes: 405, startMinute: 1046, area: 'Kadikoy' },
    ]);
  });

  it('is not confused with shifts still open for booking', () => {
    const open = screen([
      ['Müsait slotlar', 497, 80],
      ['Aralık 2026', 340, 200],
      ['00:45-02:30 (1h 45m)', 348, 400],
      ['Ayırt', 783, 400],
      ['Kadikoy s.p.', 379, 450],
      ['Ek gün saat çarpanı 1.35x', 422, 500],
    ]);
    expect(scanPhoto(open, PHOTO_DAY)).toMatchObject({ kind: 'bilgi', drafts: [], message: expect.stringContaining('Menü › Ödemeler') });
  });
});

const entry = (e: Partial<WorkEntry>): WorkEntry => ({
  id: 1,
  day: '2026-12-15',
  platformId: 2,
  minutes: 0,
  packages: 16,
  gross: 101240,
  tips: 0,
  km: null,
  area: null,
  startMinute: null,
  note: null,
  source: 'foto',
  ...e,
});

const ledger = (entries: WorkEntry[] = []): LedgerData => ({
  platforms: [{ id: 2, name: 'Yemeksepeti', color: '#000', active: true }],
  entries,
  expenses: [],
  recurring: [],
  settings: {},
});

const cards = (drafts: IncomeDraft[], data: LedgerData, before: DraftForm[] = []) => addDailyCards(before, drafts, data, (d) => toForm(d, data, 2));

describe('adding the same list again', () => {
  const drafts = [day('2026-12-15', 101240, 16), day('2026-12-14', 125010, 20)];

  it('leaves out days already saved with the same total', () => {
    const { added, known } = cards(drafts, ledger([entry({})]));
    expect(known).toBe(1);
    expect(added.map((f) => f.day)).toEqual(['2026-12-14']);
  });

  it('knows a day whose tips were typed apart', () => {
    expect(cards(drafts, ledger([entry({ gross: 98240, tips: 3000 })])).known).toBe(1);
  });

  it('updates a day that has earned more since, keeping what was typed on it', () => {
    const old = entry({ id: 7, gross: 60000, tips: 2000, packages: 9, minutes: 300, km: 85, area: 'Kadıköy', startMinute: 1080, note: 'yağmur' });
    const [form] = cards([drafts[0]], ledger([old])).added;
    expect(form.replaces?.id).toBe(7);
    expect(fromForm(form)).toEqual({
      kind: 'gelir',
      entry: { ...entry({ gross: 99240, tips: 2000, packages: 16, minutes: 300, km: 85, area: 'Kadıköy', startMinute: 1080, note: 'yağmur' }), id: undefined },
    });
    // An update is not a second copy of the entry it replaces.
    expect(batchFlags([fromForm(form)], ledger([old]))).toEqual([{ duplicate: false, overlap: false }]);
  });

  it('merges the day two overlapping screenshots share, filling a cut-off package count', () => {
    const first = cards([day('2026-12-13', 61235, null)], ledger()).added;
    const { cards: merged, added } = cards([day('2026-12-13', 61235, 6), day('2026-12-11', 128764, 19)], ledger(), first);
    expect(merged.map((f) => f.packages)).toEqual(['6']);
    expect(added.map((f) => f.day)).toEqual(['2026-12-11']);
  });
});

describe('hours from the shift history', () => {
  const h = { day: '2026-12-15', platform: 'Yemeksepeti', minutes: 338, startMinute: 1078, area: 'Kadikoy' };

  it('complete the income card of the same day', () => {
    const data = ledger();
    const [form] = cards([day('2026-12-15', 101240, 16)], data).added;
    expect(planHours([form], [h], data)).toEqual([{ hours: h, target: 'kart' }]);
    expect(fromForm(fillHours(form, [h], data))).toMatchObject({ entry: { minutes: 338, startMinute: 1078, area: 'Kadikoy' } });
  });

  it('use the spelling of the district the courier already uses', () => {
    const data = ledger([entry({ day: '2026-12-01', area: 'Kadıköy' })]);
    const [form] = cards([day('2026-12-15', 101240, 16)], data).added;
    expect(fillHours(form, [h], data).area).toBe('Kadıköy');
  });

  it('go to a saved entry that has none, never over typed hours', () => {
    const saved = entry({ id: 4 });
    expect(planHours([], [h], ledger([saved]))).toEqual([{ hours: h, target: 'kayit', entry: saved }]);
    expect(withHours(saved, h, ledger([saved]))).toEqual({ ...entry({ minutes: 338, startMinute: 1078, area: 'Kadikoy' }), id: undefined });
    expect(planHours([], [h], ledger([entry({ minutes: 300 })]))).toEqual([{ hours: h, target: 'var' }]);
    expect(planHours([], [h], ledger())).toEqual([{ hours: h, target: 'bekliyor' }]);
  });
});

describe('a week total next to its days', () => {
  const week = day('2026-12-16', 223250, 36, { tips: 3000, minutes: 742, week: { start: '2026-12-14', end: '2026-12-20' } });
  const days = [day('2026-12-15', 101240, 16), day('2026-12-14', 125010, 20)];

  it('confirms the days and is the only one held back', () => {
    const data = ledger();
    const forms = cards([week, ...days], data).added;
    expect(compareWeek(forms[0], forms, data)).toMatchObject({ ok: true });
    expect(batchFlags(forms.map(fromForm), data).map((f) => f.overlap)).toEqual([true, false, false]);
  });

  it('points at a misread package count or a missing day', () => {
    const data = ledger();
    const wrong = cards([week, { ...days[0], packages: 6 }, days[1]], data).added;
    expect(compareWeek(wrong[0], wrong, data)).toEqual({ ok: false, text: expect.stringContaining('haftada 36, günlerde 26') });
    const missing = cards([week, days[0]], data).added;
    expect(compareWeek(missing[0], missing, data)).toEqual({ ok: false, text: expect.stringContaining('Eksik gün varsa') });
  });

  it('is compared with days saved earlier, and can be saved when there are none', () => {
    const saved = ledger([entry({ id: 1 }), entry({ id: 2, day: '2026-12-14', gross: 125010, packages: 20 })]);
    const [form] = cards([week], saved).added;
    expect(compareWeek(form, [form], saved)).toMatchObject({ ok: true });
    expect(compareWeek(form, [form], ledger())).toBeNull();
    expect(fromForm(form)).toMatchObject({ entry: { note: 'Haftalık toplam', gross: 223250, tips: 3000, area: null } });
  });

  it('warns when a day is added to a week already saved as a total', () => {
    const data = ledger([entry({ day: '2026-12-20', gross: 223250, note: 'Haftalık toplam' })]);
    const [form] = cards([days[0]], data).added;
    expect(batchFlags([fromForm(form)], data)).toEqual([{ duplicate: false, overlap: true }]);
  });
});

describe('a batch of photos', () => {
  it('joins payments and shift history in either order', () => {
    const data = ledger();
    const scans = { odeme: scanPhoto(screen(PAYMENTS), PHOTO_DAY), slot: scanPhoto(screen(SHIFTS), PHOTO_DAY) };
    for (const order of [['odeme', 'slot'], ['slot', 'odeme']] as const) {
      let b = addPhotos(EMPTY_BATCH, [...order]);
      for (const uri of order) b = addScan(b, uri, scans[uri], data, 2, null);
      expect(b.cards.map((x) => [x.form.day, x.form.hours, x.form.start])).toEqual([
        ['2026-12-15', '5:38', '17:58'],
        ['2026-12-14', '6:45', '17:26'],
        ['2026-12-13', '', ''],
      ]);
      expect(b.photos.every((p) => p.status === 'hazir')).toBe(true);
    }
  });

  it('keeps a menu or map screen as a message without a card', () => {
    const menu = screen([
      ['Müsait', 570, 100],
      ['slotlar', 569, 140],
      ['Ödemeler', 569, 300],
    ]);
    const b = addScan(addPhotos(EMPTY_BATCH, ['menu']), 'menu', scanPhoto(menu, PHOTO_DAY), ledger(), 2, null);
    expect(b.cards).toEqual([]);
    expect(b.photos[0]).toMatchObject({ info: true, notes: [expect.stringContaining('Bu ekranda kazanç yok')] });
  });
});
