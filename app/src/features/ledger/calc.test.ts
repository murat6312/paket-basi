import { monthOf, weekOf } from '@/lib/dates';

import { byPlatform, byWeekday, fixedCostShare, summarize } from './calc';
import type { Expense, RecurringExpense, WorkEntry } from './types';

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
  endMonth: null,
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

  it('charges the whole monthly fixed cost to the month', () => {
    const entries = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'].map((d) => work(d));
    const s = summarize(monthOf('2026-12-10'), entries, [], [monthly(900000)], '2027-01-05');
    expect(s.fixedCosts).toBe(900000);
    expect(s.costsByType.bagkur).toBe(900000);
  });

  it('charges the current month only up to today', () => {
    const s = summarize(monthOf('2026-12-10'), [work('2026-12-10')], [], [monthly(310000)], '2026-12-10');
    expect(s.fixedCosts).toBe(100000); // 10 of 31 days so far
  });

  it('spreads fixed costs over worked days, so a week carries its share', () => {
    // 4 worked days in December, 2 of them in the week of 30 Nov - 6 Dec.
    const entries = ['2026-12-01', '2026-12-02', '2026-12-08', '2026-12-09'].map((d) => work(d));
    const week = weekOf('2026-12-02');
    const s = summarize(week, entries, [], [monthly(900000, { startMonth: '2026-12' })], '2027-01-15');
    expect(s.fixedCosts).toBe(450000);
  });

  it('spreads the current month over calendar days, so the first workday is not charged the whole month', () => {
    const s = summarize({ start: '2026-12-01', end: '2026-12-01' }, [work('2026-12-01')], [], [monthly(310000)], '2026-12-01');
    expect(s.fixedCosts).toBe(10000); // 1 of 31 days
  });
});

describe('fixedCostShare', () => {
  it('uses calendar days when nothing was worked that month', () => {
    const r = fixedCostShare([monthly(310000)], new Set(), { start: '2026-12-01', end: '2026-12-10' }, '2027-02-01');
    expect(r.total).toBe(100000); // 10 of 31 days
  });

  it('respects start and end months', () => {
    const rec = [monthly(100000, { startMonth: '2027-01' }), monthly(50000, { endMonth: '2026-11' })];
    expect(fixedCostShare(rec, new Set(), monthOf('2026-12-01')).total).toBe(0);
  });

  it('adds up every month of a longer range', () => {
    const r = fixedCostShare([monthly(100000)], new Set(), { start: '2026-01-01', end: '2026-12-31' }, '2027-01-01');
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
