import { monthOf } from '@/lib/dates';
import { formatTL } from '@/lib/money';

import { byArea, byPlatform, bySlot, byWeekday, changeAmount, firstRecordDay, fixedCostShare, shown, splitBySlot, summarize } from './calc';
import { type Expense, PAYOUT_NOTE, type RecurringExpense, WEEK_NOTE, type WorkEntry } from './types';

let nextId = 1;
const work = (day: string, p: Partial<WorkEntry> = {}): WorkEntry => ({
  id: nextId++,
  day,
  platformId: 1,
  minutes: 600,
  packages: 50,
  gross: 300000,
  tips: 0,
  km: null,
  area: null,
  startMinute: null,
  note: null,
  source: 'elle',
  ...p,
});
const cost = (day: string, amount: number, p: Partial<Expense> = {}): Expense => ({
  id: nextId++,
  day,
  type: 'yakit',
  amount,
  liters: null,
  note: null,
  source: 'elle',
  ...p,
});
const monthly = (amount: number, p: Partial<RecurringExpense> = {}): RecurringExpense => ({
  id: nextId++,
  type: 'bagkur',
  amount,
  startMonth: '2026-01',
  endMonth: null, note: null,
  ...p,
});

describe('summarize', () => {
  it('computes net, net per hour and net per package for a day', () => {
    const s = summarize(
      { start: '2026-12-10', end: '2026-12-10' },
      [work('2026-12-10', { gross: 250000, tips: 10000, minutes: 480, packages: 40 })],
      [cost('2026-12-10', 60000)],
      [],
    );
    expect(s.income).toBe(260000);
    expect(s.net).toBe(200000);
    expect(s.netPerHour).toBe(25000); // 2000 TL / 8 h = 250 TL
    expect(s.netPerPackage).toBe(5000);
    expect(s.workedDays).toBe(1);
  });

  it('returns null ratios when there are no hours or packages', () => {
    const s = summarize({ start: '2026-12-10', end: '2026-12-10' }, [work('2026-12-10', { minutes: 0, packages: 0 })], [], []);
    expect(s.netPerHour).toBeNull();
    expect(s.netPerPackage).toBeNull();
  });

  it('ignores entries and expenses outside the range', () => {
    const s = summarize(
      { start: '2026-12-10', end: '2026-12-10' },
      [work('2026-12-09'), work('2026-12-10', { gross: 100000 })],
      [cost('2026-12-11', 50000)],
      [],
    );
    expect(s.gross).toBe(100000);
    expect(s.costs).toBe(0);
  });

  it('charges the whole monthly fixed cost to a month that was used from its first day', () => {
    const entries = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'].map((d) => work(d));
    const s = summarize(monthOf('2026-12-10'), entries, [], [monthly(900000)], '2027-01-05');
    expect(s.fixedCosts).toBe(900000);
    expect(s.costsByType.bagkur).toBe(900000);
  });

  it('charges the current month only up to today', () => {
    const s = summarize(monthOf('2026-12-10'), [work('2026-11-30'), work('2026-12-10')], [], [monthly(310000)], '2026-12-10');
    expect(s.fixedCosts).toBe(100000); // 10 of 31 days so far
  });

  it('does not charge the first workday the whole month', () => {
    const s = summarize({ start: '2026-12-01', end: '2026-12-01' }, [work('2026-12-01')], [], [monthly(310000)], '2026-12-01');
    expect(s.fixedCosts).toBe(10000); // 1 of 31 days
  });
});

describe('the first month', () => {
  const payments = [monthly(980000, { startMonth: '2026-12' }), monthly(200000, { type: 'muhasebeci', startMonth: '2026-12' })];
  const day = (d: string) => ({ start: d, end: d });
  const oneDay = Math.round(980000 / 31) + Math.round(200000 / 31);

  it('charges nothing before anything is recorded', () => {
    for (const range of [day('2026-12-23'), { start: '2026-12-17', end: '2026-12-23' }, monthOf('2026-12-23')]) {
      expect(summarize(range, [], [], payments, '2026-12-23').net).toBe(0);
    }
  });

  it('starts the share on the day of the first record', () => {
    const entries = [work('2026-12-23', { gross: 200000 })];
    expect(summarize(monthOf('2026-12-23'), entries, [], payments, '2026-12-23').fixedCosts).toBe(oneDay);
    expect(summarize(day('2026-12-22'), entries, [], payments, '2026-12-23').net).toBe(0);
  });

  it('leaves the past days alone when the month ends', () => {
    const entries = ['2026-12-23', '2026-12-28', '2026-12-30'].map((d) => work(d));
    const before = summarize(day('2026-12-30'), entries, [], payments, '2026-12-31');
    const after = summarize(day('2026-12-30'), entries, [], payments, '2027-01-01');
    expect(before.fixedCosts).toBe(oneDay);
    expect(after.net).toBe(before.net);
  });

  it('takes an expense as a first record too', () => {
    expect(firstRecordDay([work('2026-12-20')], [cost('2026-12-18', 100)])).toBe('2026-12-18');
    expect(firstRecordDay([], [])).toBeNull();
  });
});

describe('hours or packages missing on some days', () => {
  // Seven days of 1.800 TL with 300 TL of fuel each; only the first one has its hours and packages.
  const range = { start: '2026-12-07', end: '2026-12-13' };
  const days = Array.from({ length: 7 }, (_, i) => `2026-12-${String(7 + i).padStart(2, '0')}`);
  const entries = days.map((d, i) => work(d, { gross: 180000, area: 'Kadıköy', startMinute: 1080, minutes: i === 0 ? 480 : 0, packages: i === 0 ? 30 : 0 }));
  const s = summarize(range, entries, days.map((d) => cost(d, 30000)), []);

  it('does not divide the net of every day by the hours of one', () => {
    expect(s.net).toBe(1050000);
    expect(s.netPerHour).toBe(18750); // (1.800 − 300) TL / 8 h
    expect(s.netPerPackage).toBe(5000); // (1.800 − 300) TL / 30
  });

  it('gives the same figure in every comparison', () => {
    const timed = entries.filter((e) => e.minutes > 0);
    for (const rows of [byPlatform(s, timed, range), byWeekday(s, timed, range), byArea(s, entries, range), bySlot(s, timed, range)]) {
      expect(rows[0].netPerHour).toBe(18750);
    }
  });

  it('counts the days whose hours are missing, a half-timed day included', () => {
    expect(s.workedDays).toBe(7);
    expect(s.entriesWithoutHours).toBe(6);
    const mixed = [work('2026-12-07'), work('2026-12-07', { minutes: 0 }), work('2026-12-08')];
    expect(summarize(range, mixed, [], []).entriesWithoutHours).toBe(1);
  });

  it('is the plain net over the hours when every day has them, costs of a day off included', () => {
    const full = [work('2026-12-07', { gross: 200000, minutes: 480 }), work('2026-12-09', { gross: 100000, minutes: 240 })];
    const t = summarize(range, full, [cost('2026-12-08', 60000)], []);
    expect(t.netPerHour).toBe(Math.round(t.net / 12));
  });
});

describe('shown figures', () => {
  it('add up on the receipt after rounding to whole lira', () => {
    const range = { start: '2026-12-07', end: '2026-12-07' };
    const s = summarize(range, [work('2026-12-07', { gross: 4276550 })], [cost('2026-12-07', 700040), cost('2026-12-07', 51400, { type: 'yemek' })], []);
    expect(formatTL(s.net)).toBe('35.251 TL'); // while the lines above it read 42.766 and 7.514
    expect(shown(s)).toEqual({ gross: 4276600, tips: 0, income: 4276600, costs: 751400, vat: 0, net: 3525200 });
  });
});

describe('platforms that pay with VAT', () => {
  const day = { start: '2026-12-01', end: '2026-12-01' };
  const paid = [cost('2026-12-01', 5_000, { type: 'kdv' }), cost('2026-12-01', 10_000)];

  it('sets the VAT aside and does not take the VAT payment a second time', () => {
    const s = summarize(day, [work('2026-12-01', { gross: 120_000, tips: 6_000 })], paid, [], '2026-12-01', true);
    expect(s.vat).toBe(20_000); // a sixth of 1.200 TL, nothing from the tip
    expect(s.net).toBe(120_000 + 6_000 - 20_000 - 10_000);
    expect(shown(s)).toMatchObject({ vat: 20_000, costs: 30_000, net: 96_000 });
  });

  it('counts the VAT payment as any other cost when the option is off', () => {
    const s = summarize(day, [work('2026-12-01', { gross: 120_000 })], paid, [], '2026-12-01');
    expect(s).toMatchObject({ vat: 0, net: 105_000 });
  });
});

describe('changing a monthly payment', () => {
  const r = monthly(980000, { id: 7, startMonth: '2026-03' });

  it('ends the old amount the month before the new one starts', () => {
    const rows = changeAmount(r, 1200000, '2027-01');
    expect(rows).toEqual([
      { ...r, endMonth: '2026-12' },
      { type: 'bagkur', amount: 1200000, startMonth: '2027-01', endMonth: null, note: null },
    ]);
    const saved = rows.map((x, i) => ({ ...x, id: i + 1 }));
    const charged = (month: string) => fixedCostShare(saved, '2026-01-01', monthOf(`${month}-01`), '2027-12-31').total;
    expect([charged('2026-12'), charged('2027-01'), charged('2027-02')]).toEqual([980000, 1200000, 1200000]);
  });

  it('corrects the whole payment when the amount changes from its first month', () => {
    expect(changeAmount(r, 1200000, '2026-03')).toEqual([{ ...r, amount: 1200000 }]);
  });

  it('keeps the last month of a payment that has ended', () => {
    expect(changeAmount({ ...r, endMonth: '2026-10' }, 1, '2026-06').map((x) => [x.startMonth, x.endMonth])).toEqual([
      ['2026-03', '2026-05'],
      ['2026-06', '2026-10'],
    ]);
  });
});

describe('fixedCostShare', () => {
  it('charges every calendar day, worked or not', () => {
    const r = fixedCostShare([monthly(310000)], '2026-01-01', { start: '2026-12-01', end: '2026-12-10' }, '2027-02-01');
    expect(r.total).toBe(100000); // 10 of 31 days
  });

  it('respects start and end months', () => {
    const rec = [monthly(100000, { startMonth: '2027-01' }), monthly(50000, { endMonth: '2026-11' })];
    expect(fixedCostShare(rec, '2026-01-01', monthOf('2026-12-01')).total).toBe(0);
  });

  it('adds up every month of a longer range', () => {
    const r = fixedCostShare([monthly(100000)], '2026-01-01', { start: '2026-01-01', end: '2026-12-31' }, '2027-01-01');
    expect(r.total).toBe(1200000);
  });
});

describe('grouping', () => {
  const range = { start: '2026-12-07', end: '2026-12-13' };
  const entries = [
    work('2026-12-07', { platformId: 1, minutes: 600, gross: 300000 }), // Monday
    work('2026-12-08', { platformId: 2, minutes: 300, gross: 200000 }), // Tuesday
  ];
  const s = summarize(range, entries, [cost('2026-12-07', 90000)], []);

  it('ranks platforms by net per hour, with costs split by hours', () => {
    const rows = byPlatform(s, entries, range);
    expect(rows.map((r) => r.key)).toEqual(['2', '1']);
    // platform 2: 2000 TL - 300 TL cost share = 1700 TL in 5 h = 340 TL/h
    expect(rows[0].netPerHour).toBe(34000);
    expect(rows[1].netPerHour).toBe(24000);
  });

  it('groups by weekday', () => {
    const rows = byWeekday(s, entries, range);
    expect(rows.map((r) => r.key).sort()).toEqual(['0', '1']);
  });
});

describe('kilometre cost', () => {
  const day = { start: '2026-12-10', end: '2026-12-10' };

  it('divides fuel, maintenance and tyres by the kilometres logged', () => {
    const s = summarize(
      day,
      [work('2026-12-10', { km: 120 })],
      [cost('2026-12-10', 36000), cost('2026-12-10', 12000, { type: 'bakim' }), cost('2026-12-10', 20000, { type: 'yemek' })],
      [],
    );
    expect(s.km).toBe(120);
    expect(s.costPerKm).toBe(400); // (360 + 120) TL / 120 km = 4 TL; the meal is not a distance cost
    expect(s.entriesWithKm).toBe(1);
    expect(s.entries).toBe(1);
  });

  it('is empty without kilometres and counts the entries that lack them', () => {
    expect(summarize(day, [work('2026-12-10')], [cost('2026-12-10', 36000)], []).costPerKm).toBeNull();
    const partial = summarize(day, [work('2026-12-10', { km: 80 }), work('2026-12-10')], [cost('2026-12-10', 36000)], []);
    expect(partial.entries).toBe(2);
    expect(partial.entriesWithKm).toBe(1);
  });
});

describe('byArea', () => {
  const range = { start: '2026-12-07', end: '2026-12-13' };

  it('ranks districts by net per hour and joins different spellings', () => {
    const entries = [
      work('2026-12-07', { area: 'Kadıköy', gross: 200000, minutes: 600 }),
      work('2026-12-08', { area: 'kadikoy ', gross: 220000, minutes: 600 }),
      work('2026-12-09', { area: 'Ümraniye', gross: 300000, minutes: 600 }),
      work('2026-12-10', { gross: 900000, minutes: 600 }), // no district: left out
    ];
    const rows = byArea(summarize(range, entries, [], []), entries, range);
    expect(rows.map((r) => r.key)).toEqual(['umraniye', 'kadikoy']);
    expect(rows[1].minutes).toBe(1200);
    expect(rows[1].netPerHour).toBe(21000);
  });

  it('lists districts whose entries have no hours, after the ranked ones', () => {
    const entries = [
      work('2026-12-07', { area: 'Kadıköy', gross: 200000, minutes: 600 }),
      work('2026-12-08', { area: 'Kadıköy', gross: 100000, minutes: 0 }),
      work('2026-12-09', { area: 'Ümraniye', gross: 300000, minutes: 0 }),
    ];
    const rows = byArea(summarize(range, entries, [], []), entries, range);
    expect(rows.map((r) => [r.key, r.minutes, r.income, r.netPerHour])).toEqual([
      ['kadikoy', 600, 200000, 20000],
      ['umraniye', 0, 300000, null],
    ]);
  });
});

describe('time of day', () => {
  it('splits a shift over the slots it touches', () => {
    // 10:00–16:00: one hour of morning, four of lunch, one of afternoon.
    expect(splitBySlot(600, 360)).toEqual({ sabah: 60, ogle: 240, ikindi: 60, aksam: 0, gece: 0 });
  });

  it('follows a shift past midnight', () => {
    // 22:00–02:00: one hour of evening, three of night.
    expect(splitBySlot(1320, 240)).toEqual({ sabah: 0, ogle: 0, ikindi: 0, aksam: 60, gece: 180 });
    // 05:00–07:00: night until 06:00, then morning.
    expect(splitBySlot(300, 120)).toEqual({ sabah: 60, ogle: 0, ikindi: 0, aksam: 0, gece: 60 });
  });

  it('keeps every minute, however long the shift', () => {
    const parts = splitBySlot(1380, 1500);
    expect(Object.values(parts).reduce((a, b) => a + b, 0)).toBe(1500);
  });

  it('ranks slots by net per hour; entries without a start time are left out', () => {
    const range = { start: '2026-12-07', end: '2026-12-13' };
    const entries = [
      work('2026-12-07', { startMinute: 660, minutes: 240, gross: 80000 }), // lunch, 200 TL/h
      work('2026-12-08', { startMinute: 1080, minutes: 300, gross: 150000 }), // evening, 300 TL/h
      work('2026-12-09', { minutes: 600, gross: 900000 }),
    ];
    const rows = bySlot(summarize(range, entries, [], []), entries, range);
    expect(rows.map((r) => [r.key, r.minutes, r.netPerHour])).toEqual([
      ['aksam', 300, 30000],
      ['ogle', 240, 20000],
    ]);
  });

  it('spreads a shift\'s income and the range\'s costs by time', () => {
    const range = { start: '2026-12-07', end: '2026-12-07' };
    // 17:00–21:00, 400 TL: one hour of afternoon, three of evening. 120 TL of fuel.
    const entries = [work('2026-12-07', { startMinute: 1020, minutes: 240, gross: 40000 })];
    const rows = bySlot(summarize(range, entries, [cost('2026-12-07', 12000)], []), entries, range);
    const bySlotKey = Object.fromEntries(rows.map((r) => [r.key, r]));
    expect(bySlotKey.ikindi).toMatchObject({ minutes: 60, income: 10000, net: 7000, netPerHour: 7000 });
    expect(bySlotKey.aksam).toMatchObject({ minutes: 180, income: 30000, net: 21000, netPerHour: 7000 });
  });
});

describe('income of several days', () => {
  const entry = { platformId: 1, minutes: 0, packages: 0, gross: 1_400_000, tips: 0, km: null, area: null, startMinute: null, source: 'foto' as const };
  const range = { start: '2026-12-01', end: '2026-12-31' };

  it('is not counted as one worked day', () => {
    const payout = { ...entry, id: 1, day: '2026-12-11', note: PAYOUT_NOTE };
    const day = { ...entry, id: 2, day: '2026-12-14', note: null };
    expect(summarize(range, [payout], [], []).workedDays).toBe(0);
    expect(summarize(range, [payout, day], [], []).workedDays).toBe(1);
  });

  it('does not stand for its weekday', () => {
    const week = { ...entry, id: 1, day: '2026-12-13', minutes: 2700, note: WEEK_NOTE };
    const day = { ...entry, id: 2, day: '2026-12-14', minutes: 480, note: null };
    const s = summarize(range, [week, day], [], []);
    expect(byWeekday(s, [week, day], range).map((r) => r.key)).toEqual(['0']);
  });
});
