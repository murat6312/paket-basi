import type { LedgerData } from '../ledger/db';
import type { WorkEntry } from '../ledger/types';
import { estimateTax, readTaxSettings, rulesFor, tariff, TAX_RULES } from './tax';

const rules2026 = TAX_RULES[2026];
const TL = (n: number) => n * 100;

describe('2026 tariff', () => {
  it.each([
    [0, 0],
    [190_000, 28_500],
    [400_000, 70_500],
    [1_000_000, 232_500],
    [5_300_000, 1_737_500],
    [6_300_000, 2_137_500],
  ])('%d TL → %d TL', (income, tax) => {
    expect(tariff(TL(income), rules2026)).toBe(TL(tax));
  });

  it('falls back to the latest known year', () => {
    expect(rulesFor(2027).year).toBe(2026);
    expect(rulesFor(2026).year).toBe(2026);
  });
});

describe('settings', () => {
  it('defaults to "unknown" and no exemption', () => {
    expect(readTaxSettings({})).toEqual({ method: 'bilmiyorum', young: false });
    expect(readTaxSettings({ vergi_usul: 'gercek', vergi_genc: '1' })).toEqual({ method: 'gercek', young: true });
  });
});

/** One day's work per day in [from, to] with the given gross, no costs. */
function ledger(days: string[], grossPerDay: number): LedgerData {
  const entries: WorkEntry[] = days.map((day, i) => ({
    id: i + 1,
    day,
    platformId: 1,
    minutes: 600,
    packages: 30,
    gross: grossPerDay,
    tips: 0,
    km: null,
    area: null,
    startMinute: null,
    note: null,
    source: 'elle',
  }));
  return { platforms: [], entries, expenses: [], recurring: [], settings: {} };
}

const everyDay = (year: number) =>
  Array.from({ length: 365 }, (_, i) => {
    const d = new Date(year, 0, 1 + i);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });

describe('estimateTax', () => {
  // A finished year with 365 × 2.000 TL = 730.000 TL profit.
  const data = ledger(everyDay(2026), TL(2_000));
  const year = { start: '2026-01-01', end: '2026-12-31' };
  const fullYearTax = TL(70_500) + TL(330_000 * 0.27); // 159.600 TL

  it('taxes a finished year with the tariff', () => {
    const e = estimateTax(year, data, { method: 'gercek', young: false }, '2027-02-01');
    expect(e.annualProfit).toBe(TL(730_000));
    expect(e.tax).toBe(fullYearTax);
  });

  it('gives a month its share at the year’s effective rate', () => {
    const e = estimateTax({ start: '2026-03-01', end: '2026-03-31' }, data, { method: 'gercek', young: false }, '2027-02-01');
    expect(e.tax).toBe(Math.round(TL(62_000) * (fullYearTax / TL(730_000))));
  });

  it('applies the young entrepreneur exemption', () => {
    const e = estimateTax(year, data, { method: 'gercek', young: true }, '2027-02-01');
    expect(e.tax).toBe(tariff(TL(330_000), rules2026)); // 730.000 − 400.000
  });

  it('is zero under the simplified method and unknown when not chosen', () => {
    expect(estimateTax(year, data, { method: 'basit', young: false }, '2027-02-01').tax).toBe(0);
    expect(estimateTax(year, data, { method: 'bilmiyorum', young: false }, '2027-02-01').tax).toBeNull();
  });

  it('scales the current year to twelve months', () => {
    // 59 days of data by 28 Feb → 118.000 TL so far → about 730.000 TL for the year.
    const e = estimateTax({ start: '2026-02-01', end: '2026-02-28' }, data, { method: 'gercek', young: false }, '2026-02-28');
    expect(e.annualProfit).toBe(TL(730_000));
    expect(e.tax).toBe(Math.round(TL(56_000) * (fullYearTax / TL(730_000))));
  });

  it('does not blow up a strong first week into a huge year', () => {
    const e = estimateTax({ start: '2026-01-01', end: '2026-01-05' }, data, { method: 'gercek', young: false }, '2026-01-05');
    expect(e.annualProfit).toBe(Math.round((TL(10_000) * 365) / 30));
  });

  it('scales by the days since the first record, not since 1 January', () => {
    // Started on 1 December: 11 days × 2.000 TL by 11 December, scaled over 30 days (the minimum).
    const december = ledger(everyDay(2026).filter((d) => d >= '2026-12-01' && d <= '2026-12-11'), TL(2_000));
    const e = estimateTax({ start: '2026-12-01', end: '2026-12-31' }, december, { method: 'gercek', young: false }, '2026-12-11');
    expect(e.annualProfit).toBe(Math.round((TL(22_000) * 365) / 30));
    // 60 days of data from 13 October: scaled over 60 days, the same as a full year of 2.000 TL a day.
    const autumn = ledger(everyDay(2026).filter((d) => d >= '2026-10-13' && d <= '2026-12-11'), TL(2_000));
    expect(estimateTax({ start: '2026-12-01', end: '2026-12-31' }, autumn, { method: 'gercek', young: false }, '2026-12-11').annualProfit).toBe(TL(730_000));
  });

  it('charges nothing on a loss', () => {
    const loss = { ...data, expenses: [{ id: 1, day: '2026-06-01', type: 'bakim' as const, amount: TL(1_000_000), liters: null, note: null, source: 'elle' as const }] };
    expect(estimateTax(year, loss, { method: 'gercek', young: false }, '2027-02-01').tax).toBe(0);
  });

  it('takes the first days of a year from the last twelve months', () => {
    // 2.000 TL a day through 2026, and two good days in January.
    const january = ledger([...everyDay(2026), '2027-01-01', '2027-01-02'], TL(2_000));
    const rate = (asOf: string) => estimateTax({ start: asOf, end: asOf }, january, { method: 'gercek', young: false }, asOf).effectiveRate;
    expect(rate('2026-12-31')).toBeCloseTo(0.2186, 4);
    expect(rate('2027-01-01')).toBeCloseTo(rate('2026-12-31'), 4);
    expect(rate('2027-01-02')).toBeCloseTo(rate('2026-12-31'), 4);
  });

  it('takes the income tax already paid off the estimate, and does not deduct fines', () => {
    const cost = (type: 'vergi' | 'ceza', amount: number) => ({ id: 1, day: '2026-06-01', type, amount, liters: null, note: null, source: 'elle' as const });
    const estimate = (type: 'vergi' | 'ceza') =>
      estimateTax(year, { ...data, expenses: [cost(type, TL(20_000))] }, { method: 'gercek', young: false }, '2027-02-01').tax;
    expect(estimate('vergi')).toBe(fullYearTax - TL(20_000));
    expect(estimate('ceza')).toBe(fullYearTax);
  });

  it('taxes the income without the VAT in it', () => {
    const withVat = { ...ledger(everyDay(2026), TL(2_400)), settings: { vergi_kdv: '1', vergi_usul: 'gercek' } };
    expect(estimateTax(year, withVat, { method: 'gercek', young: false }, '2027-02-01').tax).toBe(fullYearTax);
  });
});
