import { type Day, daysInMonth, inRange, monthsIn, type Range, today, weekdayIndex } from '@/lib/dates';

import type { Expense, ExpenseType, RecurringExpense, WorkEntry } from './types';

export type Summary = {
  gross: number;
  tips: number;
  income: number;
  /** One-off expenses dated inside the range. */
  variableCosts: number;
  /** Share of monthly recurring costs that falls on the range. */
  fixedCosts: number;
  costs: number;
  net: number;
  minutes: number;
  packages: number;
  workedDays: number;
  /** kuruş per hour; null when no hours were logged. */
  netPerHour: number | null;
  netPerPackage: number | null;
  costsByType: Partial<Record<ExpenseType, number>>;
};

function recurringActive(r: RecurringExpense, monthKey: string): boolean {
  return monthKey >= r.startMonth && (r.endMonth == null || monthKey <= r.endMonth);
}

/**
 * A finished month's fixed costs are spread over the days worked that month, so a week carries its fair share.
 * The current month (and a month with no work) is spread over calendar days: otherwise the first day worked
 * in a month would carry the whole month's costs. Days after `asOf` are not charged yet, so the current
 * month shows costs to date next to income to date.
 */
export function fixedCostShare(
  recurring: RecurringExpense[],
  allWorkDays: Set<string>,
  range: Range,
  asOf: Day = today(),
): { total: number; byType: Partial<Record<ExpenseType, number>> } {
  const currentMonth = asOf.slice(0, 7);
  let total = 0;
  const byType: Partial<Record<ExpenseType, number>> = {};
  for (const monthKey of monthsIn(range)) {
    const active = recurring.filter((r) => recurringActive(r, monthKey));
    if (active.length === 0) continue;
    const workedInMonth = [...allWorkDays].filter((d) => d.startsWith(monthKey));
    let share: number;
    if (workedInMonth.length > 0 && monthKey < currentMonth) {
      share = workedInMonth.filter((d) => inRange(d, range)).length / workedInMonth.length;
    } else {
      const n = daysInMonth(monthKey);
      let inside = 0;
      for (let i = 1; i <= n; i++) {
        const day = `${monthKey}-${String(i).padStart(2, '0')}`;
        if (inRange(day, range) && day <= asOf) inside++;
      }
      share = inside / n;
    }
    for (const r of active) {
      const part = Math.round(r.amount * share);
      total += part;
      byType[r.type] = (byType[r.type] ?? 0) + part;
    }
  }
  return { total, byType };
}

export function summarize(
  range: Range,
  entries: WorkEntry[],
  expenses: Expense[],
  recurring: RecurringExpense[],
  asOf: Day = today(),
): Summary {
  const inside = entries.filter((e) => inRange(e.day, range));
  const gross = inside.reduce((s, e) => s + e.gross, 0);
  const tips = inside.reduce((s, e) => s + e.tips, 0);
  const minutes = inside.reduce((s, e) => s + e.minutes, 0);
  const packages = inside.reduce((s, e) => s + e.packages, 0);
  const workedDays = new Set(inside.map((e) => e.day)).size;

  const costsByType: Partial<Record<ExpenseType, number>> = {};
  let variableCosts = 0;
  for (const x of expenses) {
    if (!inRange(x.day, range)) continue;
    variableCosts += x.amount;
    costsByType[x.type] = (costsByType[x.type] ?? 0) + x.amount;
  }
  const fixed = fixedCostShare(recurring, new Set(entries.map((e) => e.day)), range, asOf);
  for (const [type, amount] of Object.entries(fixed.byType) as [ExpenseType, number][]) {
    costsByType[type] = (costsByType[type] ?? 0) + amount;
  }

  const income = gross + tips;
  const costs = variableCosts + fixed.total;
  const net = income - costs;
  return {
    gross,
    tips,
    income,
    variableCosts,
    fixedCosts: fixed.total,
    costs,
    net,
    minutes,
    packages,
    workedDays,
    netPerHour: minutes > 0 ? Math.round((net * 60) / minutes) : null,
    netPerPackage: packages > 0 ? Math.round(net / packages) : null,
    costsByType,
  };
}

export type GroupRow = { key: string; minutes: number; income: number; net: number; netPerHour: number | null };

/**
 * Net per hour by group. Costs are not tied to a platform or weekday, so each group
 * carries the range's costs in proportion to its hours.
 */
function groupBy(summary: Summary, entries: WorkEntry[], range: Range, keyOf: (e: WorkEntry) => string): GroupRow[] {
  const groups = new Map<string, { minutes: number; income: number }>();
  for (const e of entries) {
    if (!inRange(e.day, range)) continue;
    const g = groups.get(keyOf(e)) ?? { minutes: 0, income: 0 };
    g.minutes += e.minutes;
    g.income += e.gross + e.tips;
    groups.set(keyOf(e), g);
  }
  const rows: GroupRow[] = [];
  for (const [key, g] of groups) {
    const costShare = summary.minutes > 0 ? (summary.costs * g.minutes) / summary.minutes : 0;
    const net = Math.round(g.income - costShare);
    rows.push({ key, minutes: g.minutes, income: g.income, net, netPerHour: g.minutes > 0 ? Math.round((net * 60) / g.minutes) : null });
  }
  return rows.sort((a, b) => (b.netPerHour ?? -Infinity) - (a.netPerHour ?? -Infinity));
}

export function byPlatform(summary: Summary, entries: WorkEntry[], range: Range): GroupRow[] {
  return groupBy(summary, entries, range, (e) => String(e.platformId ?? 0));
}

export function byWeekday(summary: Summary, entries: WorkEntry[], range: Range): GroupRow[] {
  return groupBy(summary, entries, range, (e) => String(weekdayIndex(e.day)));
}
