import { type Day, daysInMonth, inRange, monthsIn, type Range, today, weekdayIndex } from '@/lib/dates';

import { areaKey } from './areas';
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
  /** Kilometres logged in the range, and how many of its entries carry a figure. */
  km: number;
  entries: number;
  entriesWithKm: number;
  /** Fuel, maintenance and tyres per kilometre, in kuruş; null when no kilometres were logged. */
  costPerKm: number | null;
};

/** The costs that grow with distance. */
const KM_COSTS: ExpenseType[] = ['yakit', 'bakim', 'lastik'];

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
  const km = inside.reduce((sum, e) => sum + (e.km ?? 0), 0);
  const kmCosts = KM_COSTS.reduce((sum, type) => sum + (costsByType[type] ?? 0), 0);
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
    km,
    entries: inside.length,
    entriesWithKm: inside.filter((e) => e.km != null && e.km > 0).length,
    costPerKm: km > 0 ? Math.round(kmCosts / km) : null,
  };
}

export type GroupRow = { key: string; minutes: number; income: number; net: number; netPerHour: number | null };

/** A share of one entry that belongs to a group. */
type Part = { key: string; minutes: number; income: number };

/**
 * Net per hour by group. Costs are not tied to a platform, weekday, district or time of day, so each group
 * carries the range's costs in proportion to its hours.
 */
function groupBy(summary: Summary, entries: WorkEntry[], range: Range, partsOf: (e: WorkEntry) => Part[]): GroupRow[] {
  const groups = new Map<string, { minutes: number; income: number }>();
  for (const e of entries) {
    if (!inRange(e.day, range)) continue;
    for (const part of partsOf(e)) {
      const g = groups.get(part.key) ?? { minutes: 0, income: 0 };
      g.minutes += part.minutes;
      g.income += part.income;
      groups.set(part.key, g);
    }
  }
  const rows: GroupRow[] = [];
  for (const [key, g] of groups) {
    const costShare = summary.minutes > 0 ? (summary.costs * g.minutes) / summary.minutes : 0;
    const net = Math.round(g.income - costShare);
    rows.push({ key, minutes: g.minutes, income: Math.round(g.income), net, netPerHour: g.minutes > 0 ? Math.round((net * 60) / g.minutes) : null });
  }
  return rows.sort((a, b) => (b.netPerHour ?? -Infinity) - (a.netPerHour ?? -Infinity));
}

const whole = (e: WorkEntry, key: string): Part[] => [{ key, minutes: e.minutes, income: e.gross + e.tips }];

export function byPlatform(summary: Summary, entries: WorkEntry[], range: Range): GroupRow[] {
  return groupBy(summary, entries, range, (e) => whole(e, String(e.platformId ?? 0)));
}

export function byWeekday(summary: Summary, entries: WorkEntry[], range: Range): GroupRow[] {
  return groupBy(summary, entries, range, (e) => whole(e, String(weekdayIndex(e.day))));
}

/**
 * By district; entries without a district are left out. Keys come from `areaKey`. Hours are not needed to be
 * listed: a district whose entries have no hours gets a row with its income and no figure per hour.
 */
export function byArea(summary: Summary, entries: WorkEntry[], range: Range): GroupRow[] {
  const withArea = entries.filter((e) => e.area && inRange(e.day, range));
  const rows = groupBy(summary, withArea.filter((e) => e.minutes > 0), range, (e) => whole(e, areaKey(e.area!)));
  const untimed = new Map<string, number>();
  for (const e of withArea) {
    const key = areaKey(e.area!);
    if (e.minutes > 0 || rows.some((r) => r.key === key)) continue;
    untimed.set(key, (untimed.get(key) ?? 0) + e.gross + e.tips);
  }
  for (const [key, income] of untimed) rows.push({ key, minutes: 0, income, net: income, netPerHour: null });
  return rows;
}

/** Times of day, in minutes after midnight. Lunch and dinner are the delivery peaks; the night slot wraps past midnight. */
export const SLOTS = [
  { key: 'sabah', label: 'Sabah (06–11)' },
  { key: 'ogle', label: 'Öğle (11–15)' },
  { key: 'ikindi', label: 'İkindi (15–18)' },
  { key: 'aksam', label: 'Akşam (18–23)' },
  { key: 'gece', label: 'Gece (23–06)' },
] as const;
export type SlotKey = (typeof SLOTS)[number]['key'];

const DAY_MINUTES = 1440;
const SLOT_EDGES: [until: number, key: SlotKey][] = [
  [360, 'gece'],
  [660, 'sabah'],
  [900, 'ogle'],
  [1080, 'ikindi'],
  [1380, 'aksam'],
  [DAY_MINUTES, 'gece'],
];

/** Minutes of a shift that fall in each time of day. A shift may run past midnight. */
export function splitBySlot(startMinute: number, minutes: number): Record<SlotKey, number> {
  const out: Record<SlotKey, number> = { sabah: 0, ogle: 0, ikindi: 0, aksam: 0, gece: 0 };
  let t = ((Math.floor(startMinute) % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;
  let left = Math.max(0, Math.round(minutes));
  while (left > 0) {
    const [until, key] = SLOT_EDGES.find(([edge]) => t < edge)!;
    const take = Math.min(left, until - t);
    out[key] += take;
    left -= take;
    t = (t + take) % DAY_MINUTES;
  }
  return out;
}

/**
 * By time of day; only entries with a start time and hours count. A shift's income is spread evenly over its
 * hours, so a slot's figure is an average over the shifts that touched it, not what was earned in that exact hour.
 */
export function bySlot(summary: Summary, entries: WorkEntry[], range: Range): GroupRow[] {
  return groupBy(summary, entries, range, (e) => {
    if (e.startMinute == null || e.minutes <= 0) return [];
    const income = e.gross + e.tips;
    return Object.entries(splitBySlot(e.startMinute, e.minutes))
      .filter(([, slotMinutes]) => slotMinutes > 0)
      .map(([key, slotMinutes]) => ({ key, minutes: slotMinutes, income: (income * slotMinutes) / e.minutes }));
  });
}
