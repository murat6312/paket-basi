// What is free and what a subscription unlocks, as planned:
//   free: daily entries and expenses, summaries for the last 30 days
//   paid: full history, comparison, tax estimate, backup export
// Prices are not kept here: the store returns them for the courier's country.

import { addDays, type Day, type Range } from '@/lib/dates';

/**
 * While false nothing is locked and the subscription screen sells nothing.
 * Turn it on only after the store products exist and a purchase has been tested end to end (docs/abonelik.md).
 */
export const PAYWALL_ENABLED = false;

/** A free user sees summaries for this many days, counting today. */
export const FREE_HISTORY_DAYS = 30;

export const PAID_FEATURES = ['gecmis', 'karsilastirma', 'vergi', 'yedek'] as const;
export type PaidFeature = (typeof PAID_FEATURES)[number];

export type Entitlement = {
  /** True while a subscription or its free trial is active, as the store reports it. */
  active: boolean;
  /** Whether the active period is the free trial. */
  trial: boolean;
  /** Day the current period ends, when the store gives one. */
  until: Day | null;
};

export const NO_SUBSCRIPTION: Entitlement = { active: false, trial: false, until: null };

export function canUse(_feature: PaidFeature, entitlement: Entitlement, paywall: boolean = PAYWALL_ENABLED): boolean {
  return !paywall || entitlement.active;
}

/**
 * The part of `range` whose records a user may see. Without full history that is the last
 * FREE_HISTORY_DAYS days up to `asOf`; null when the range ends before them.
 */
export function visibleRange(range: Range, asOf: Day, fullHistory: boolean): Range | null {
  if (fullHistory) return range;
  const earliest = addDays(asOf, -(FREE_HISTORY_DAYS - 1));
  if (range.end < earliest) return null;
  return range.start >= earliest ? range : { start: earliest, end: range.end };
}

/** The rows of the comparison table on the subscription screen. */
export const PLAN_ROWS: { label: string; free: string; paid: string }[] = [
  { label: 'Günlük kazanç ve masraf kaydı', free: 'Var', paid: 'Var' },
  { label: 'Net ve saat başı net özeti', free: `Son ${FREE_HISTORY_DAYS} gün`, paid: 'Tüm geçmiş' },
  { label: 'Platform, gün, ilçe ve saat karşılaştırması', free: 'Yok', paid: 'Var' },
  { label: 'Vergi tahmini', free: 'Yok', paid: 'Var' },
  { label: 'Yedeği dışa aktarma', free: 'Yok', paid: 'Var' },
];
