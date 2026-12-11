// Income tax ESTIMATE for a self-employed courier. Not tax advice: the screens say so next to every figure.
//
// Rules, checked 2026-12-10:
// - 2026 tariff for non-wage income: GVK 103 as revalued by Gelir Vergisi Genel Tebliği Seri No. 332
//   (Resmî Gazete 31.12.2025), https://www.alomaliye.com/2025/12/31/gelir-vergisi-genel-tebligi-seri-no-332-gvk-332/
// - Simplified method (basit usul) business income is exempt (GVK mükerrer 20/A).
// - Young entrepreneur exemption (GVK mükerrer 20): 400.000 TL for 2026,
//   https://www.muhasebenews.com/2026-yili-genc-girisimci-vergi-tesviki-uygulamasi/
// Assumptions: platform payouts are entered without VAT (VAT is collected and passed on); Bağ-Kur is already
// deducted as a cost; provisional tax (geçici vergi) is a prepayment of the same annual tax.

import { type Day, fromDay, type Range } from '@/lib/dates';

import { summarize } from '../ledger/calc';
import type { LedgerData } from '../ledger/db';

export type TaxMethod = 'basit' | 'gercek' | 'bilmiyorum';
export type TaxSettings = { method: TaxMethod; young: boolean };

export const TAX_METHOD_LABELS: Record<TaxMethod, string> = { gercek: 'Gerçek usul', basit: 'Basit usul', bilmiyorum: 'Seçilmedi' };

type YearRules = { brackets: [upTo: number, ratePercent: number][]; youngExemption: number };

/** Amounts in kuruş. A year without its own rules uses the latest known year. */
export const TAX_RULES: Record<number, YearRules> = {
  2026: {
    brackets: [
      [19_000_000, 15],
      [40_000_000, 20],
      [100_000_000, 27],
      [530_000_000, 35],
      [Infinity, 40],
    ],
    youngExemption: 40_000_000,
  },
};

export function rulesFor(year: number): { year: number; rules: YearRules } {
  const known = Object.keys(TAX_RULES).map(Number).sort();
  const y = known.includes(year) ? year : known.filter((k) => k <= year).at(-1) ?? known[0];
  return { year: y, rules: TAX_RULES[y] };
}

/** Progressive income tax on an annual taxable amount (kuruş). */
export function tariff(taxable: number, rules: YearRules): number {
  let tax = 0;
  let lower = 0;
  for (const [upTo, rate] of rules.brackets) {
    if (taxable <= lower) break;
    tax += ((Math.min(taxable, upTo) - lower) * rate) / 100;
    lower = upTo;
  }
  return Math.round(tax);
}

export function readTaxSettings(settings: Record<string, string>): TaxSettings {
  const m = settings.vergi_usul;
  return { method: m === 'basit' || m === 'gercek' ? m : 'bilmiyorum', young: settings.vergi_genc === '1' };
}

export type TaxEstimate = {
  /** null when the method is unknown: the screen asks the courier to choose it. */
  tax: number | null;
  /** Expected profit for the whole year, the base of the rate. */
  annualProfit: number;
  effectiveRate: number;
  year: number;
};

/** The first day of the year (up to `asOf`) with an entry, an expense or a fixed cost; `asOf` when there is none. */
function firstRecord(data: LedgerData, yearStart: Day, asOf: Day): Day {
  const days = [
    ...data.entries.map((e) => e.day),
    ...data.expenses.map((x) => x.day),
    ...data.recurring.map((r) => `${r.startMonth}-01`),
  ].map((d) => (d < yearStart ? yearStart : d));
  return days.filter((d) => d <= asOf).sort()[0] ?? asOf;
}

/**
 * Tax for a range = range profit × the year's expected effective rate.
 * The current year's profit so far is scaled to a full year by the days since the first record of the year
 * (at least 30, so a good first week does not imply a huge year): a courier who started in December is not
 * averaged over January to November. Past years use their actual profit.
 */
export function estimateTax(range: Range, data: LedgerData, settings: TaxSettings, asOf: Day): TaxEstimate {
  const year = Number(range.end.slice(0, 4));
  const { year: rulesYear, rules } = rulesFor(year);
  const yearStart = `${year}-01-01`;
  const yearEnd = `${year}-12-31`;
  const isCurrent = asOf >= yearStart && asOf <= yearEnd;
  const toDate = summarize({ start: yearStart, end: isCurrent ? asOf : yearEnd }, data.entries, data.expenses, data.recurring, asOf);

  let annualProfit = toDate.net;
  if (isCurrent) {
    const elapsed = Math.round((fromDay(asOf).getTime() - fromDay(firstRecord(data, yearStart, asOf)).getTime()) / 86_400_000) + 1;
    annualProfit = Math.round((toDate.net * 365) / Math.max(elapsed, 30));
  }
  const empty = { annualProfit, effectiveRate: 0, year: rulesYear };
  if (settings.method === 'bilmiyorum') return { ...empty, tax: null };
  if (settings.method === 'basit' || annualProfit <= 0) return { ...empty, tax: 0 };

  const taxable = Math.max(0, annualProfit - (settings.young ? rules.youngExemption : 0));
  const effectiveRate = tariff(taxable, rules) / annualProfit;
  const rangeProfit = summarize(range, data.entries, data.expenses, data.recurring, asOf).net;
  return { ...empty, effectiveRate, tax: Math.max(0, Math.round(rangeProfit * effectiveRate)) };
}
