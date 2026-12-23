// Income tax ESTIMATE for a self-employed courier. Not tax advice: the screens say so next to every figure.
//
// Rules, checked 2026-12-10:
// - 2026 tariff for non-wage income: GVK 103 as revalued by Gelir Vergisi Genel Tebliği Seri No. 332
//   (Resmî Gazete 31.12.2025), https://www.alomaliye.com/2025/12/31/gelir-vergisi-genel-tebligi-seri-no-332-gvk-332/
// - Simplified method (basit usul) business income is exempt (GVK mükerrer 20/A).
// - Young entrepreneur exemption (GVK mükerrer 20): 400.000 TL for 2026,
//   https://www.muhasebenews.com/2026-yili-genc-girisimci-vergi-tesviki-uygulamasi/
// - Fines and the income tax itself are not deductible (GVK 41).
// Assumptions: platform payouts are entered without VAT, or the VAT in them is set aside (VAT_SETTING); Bağ-Kur is
// already deducted as a cost; provisional tax (geçici vergi) is a prepayment of the same annual tax.

import { addDays, type Day, fromDay, type Range } from '@/lib/dates';

import { firstRecordDay, summaryOf } from '../ledger/calc';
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

const daysFrom = (start: Day, end: Day) => Math.round((fromDay(end).getTime() - fromDay(start).getTime()) / 86_400_000) + 1;

/** Profit as the tax office counts it, and the income tax already paid in the range. */
function taxableIn(data: LedgerData, range: Range, asOf: Day): { profit: number; paid: number } {
  const s = summaryOf(data, range, asOf);
  const paid = s.costsByType.vergi ?? 0;
  return { profit: s.net + paid + (s.costsByType.ceza ?? 0), paid };
}

/** The first day from `start` on (up to `asOf`) that the ledger covers; `asOf` when it is empty. */
function firstDay(data: LedgerData, start: Day, asOf: Day): Day {
  const first = firstRecordDay(data.entries, data.expenses) ?? asOf;
  return first < start ? start : first > asOf ? asOf : first;
}

/**
 * Tax for a range = range profit × the year's expected effective rate.
 * The current year's profit so far is scaled to a full year by the days since the first record of the year
 * (at least 30, so a good first week does not imply a huge year): a courier who started in December is not
 * averaged over January to November. In the first 60 days of a year the last 365 days are taken instead: a few days
 * of January say little about the year. Past years use their actual profit.
 * Income tax payments already in the ledger lowered the net, so they come off the estimate.
 */
export function estimateTax(range: Range, data: LedgerData, settings: TaxSettings, asOf: Day): TaxEstimate {
  const year = Number(range.end.slice(0, 4));
  const { year: rulesYear, rules } = rulesFor(year);
  const yearStart = `${year}-01-01`;
  const yearEnd = `${year}-12-31`;
  const isCurrent = asOf >= yearStart && asOf <= yearEnd;
  let annualProfit: number;
  if (isCurrent) {
    const from = firstDay(data, daysFrom(yearStart, asOf) < 60 ? addDays(asOf, -364) : yearStart, asOf);
    annualProfit = Math.round((taxableIn(data, { start: from, end: asOf }, asOf).profit * 365) / Math.max(daysFrom(from, asOf), 30));
  } else {
    annualProfit = taxableIn(data, { start: yearStart, end: yearEnd }, asOf).profit;
  }
  const empty = { annualProfit, effectiveRate: 0, year: rulesYear };
  if (settings.method === 'bilmiyorum') return { ...empty, tax: null };
  if (settings.method === 'basit' || annualProfit <= 0) return { ...empty, tax: 0 };

  const taxable = Math.max(0, annualProfit - (settings.young ? rules.youngExemption : 0));
  const effectiveRate = tariff(taxable, rules) / annualProfit;
  const { profit, paid } = taxableIn(data, range, asOf);
  return { ...empty, effectiveRate, tax: Math.max(0, Math.round(profit * effectiveRate) - paid) };
}
