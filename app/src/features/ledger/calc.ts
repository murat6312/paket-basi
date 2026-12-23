import { addMonths, type Day, daysInMonth, inRange, monthsIn, type Range, today, weekdayIndex } from '@/lib/dates';

import { areaKey } from './areas';
import type { LedgerData } from './db';
import { type Expense, type ExpenseType, isDaily, type RecurringExpense, type WorkEntry } from './types';

export type Summary = {
  gross: number;
  tips: number;
  income: number;
  /** One-off expenses dated inside the range. */
  variableCosts: number;
  /** Share of monthly recurring costs that falls on the range. */
  fixedCosts: number;
  costs: number;
  /** VAT set aside from the platform income; part of the costs. */
  vat: number;
  net: number;
  minutes: number;
  packages: number;
  /** Days with an earning of their own; a payout or a week's total does not say how many days were worked. */
  workedDays: number;
  /** Entries that lack their hours: they have no part in the figures per hour. */
  entriesWithoutHours: number;
  /** kuruş per hour, from the entries that carry hours; null when none does. */
  netPerHour: number | null;
  /** kuruş per package, from the entries that carry a package count. */
  netPerPackage: number | null;
  /** The part of the costs that belongs to the entries with hours; the rest stays with the days without them. */
  timedCosts: number;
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

/** The day the ledger starts: its earliest earning or expense, null while it is empty. */
export function firstRecordDay(entries: { day: Day }[], expenses: { day: Day }[]): Day | null {
  return [...entries, ...expenses].reduce<Day | null>((first, x) => (first == null || x.day < first ? x.day : first), null);
}

/**
 * Monthly payments are spread evenly over the days of their month, worked or not, so a past day's net never changes
 * when the month ends. The days before `since` (the first record) are not charged: a courier who starts in the middle
 * of a month would otherwise begin with a loss. Days after `asOf` are not charged yet either, so the current month
 * shows costs to date next to income to date.
 */
export function fixedCostShare(
  recurring: RecurringExpense[],
  since: Day | null,
  range: Range,
  asOf: Day = today(),
): { total: number; byType: Partial<Record<ExpenseType, number>> } {
  let total = 0;
  const byType: Partial<Record<ExpenseType, number>> = {};
  if (since == null) return { total, byType };
  for (const monthKey of monthsIn(range)) {
    const active = recurring.filter((r) => recurringActive(r, monthKey));
    if (active.length === 0) continue;
    const n = daysInMonth(monthKey);
    let inside = 0;
    for (let i = 1; i <= n; i++) {
      const day = `${monthKey}-${String(i).padStart(2, '0')}`;
      if (inRange(day, range) && day >= since && day <= asOf) inside++;
    }
    for (const r of active) {
      const part = Math.round((r.amount * inside) / n);
      total += part;
      byType[r.type] = (byType[r.type] ?? 0) + part;
    }
  }
  return { total, byType };
}

/**
 * The rows that take a payment's place when its amount changes from `month` on: the first one keeps the id and ends
 * the month before, the second one is new. From the first month on it is a correction of the whole payment.
 */
export function changeAmount(r: RecurringExpense, amount: number, month: string): [RecurringExpense, ...Omit<RecurringExpense, 'id'>[]] {
  if (month <= r.startMonth) return [{ ...r, amount }];
  return [
    { ...r, endMonth: addMonths(month, -1) },
    { type: r.type, amount, startMonth: month, endMonth: r.endMonth, note: r.note },
  ];
}

/** Couriers' invoices carry the general VAT rate. */
const VAT_PERCENT = 20;
export const VAT_SETTING = 'vergi_kdv';

/** The figures of a range, with the courier's own settings. */
export function summaryOf(data: LedgerData, range: Range, asOf: Day): Summary {
  const vatIncluded = data.settings[VAT_SETTING] === '1' && data.settings.vergi_usul !== 'basit';
  return summarize(range, data.entries, data.expenses, data.recurring, asOf, vatIncluded);
}

/**
 * `vatIncluded`: the platforms pay with VAT, which the courier passes on to the state. It is set aside as a cost of the
 * day it is earned, so the VAT payments themselves are not counted a second time.
 */
export function summarize(
  range: Range,
  entries: WorkEntry[],
  expenses: Expense[],
  recurring: RecurringExpense[],
  asOf: Day = today(),
  vatIncluded = false,
): Summary {
  const inside = entries.filter((e) => inRange(e.day, range));
  const gross = inside.reduce((s, e) => s + e.gross, 0);
  const tips = inside.reduce((s, e) => s + e.tips, 0);
  const minutes = inside.reduce((s, e) => s + e.minutes, 0);
  const packages = inside.reduce((s, e) => s + e.packages, 0);
  const workedDays = new Set(inside.filter(isDaily).map((e) => e.day)).size;

  const costsByType: Partial<Record<ExpenseType, number>> = {};
  let variableCosts = 0;
  for (const x of expenses) {
    if (!inRange(x.day, range) || (vatIncluded && x.type === 'kdv')) continue;
    variableCosts += x.amount;
    costsByType[x.type] = (costsByType[x.type] ?? 0) + x.amount;
  }
  const fixed = fixedCostShare(recurring, firstRecordDay(entries, expenses), range, asOf);
  for (const [type, amount] of Object.entries(fixed.byType) as [ExpenseType, number][]) {
    costsByType[type] = (costsByType[type] ?? 0) + amount;
  }

  const vat = vatIncluded ? Math.round((gross * VAT_PERCENT) / (100 + VAT_PERCENT)) : 0;
  if (vat > 0) costsByType.kdv = vat;

  const income = gross + tips;
  const costs = variableCosts + fixed.total + vat;
  const net = income - costs;
  // Hours and packages are often missing on some days. The figures per hour and per package use the entries that have
  // them, each with the part of the costs its income is of the whole: a full tank or a repair serves more than its day.
  const partOf = (some: WorkEntry[]) => (income > 0 ? some.reduce((sum, e) => sum + e.gross + e.tips, 0) / income : 0);
  const timedPart = partOf(inside.filter((e) => e.minutes > 0));
  const countedPart = partOf(inside.filter((e) => e.packages > 0));
  const km = inside.reduce((sum, e) => sum + (e.km ?? 0), 0);
  const kmCosts = KM_COSTS.reduce((sum, type) => sum + (costsByType[type] ?? 0), 0);
  return {
    gross,
    tips,
    income,
    variableCosts,
    fixedCosts: fixed.total,
    costs,
    vat,
    net,
    minutes,
    packages,
    workedDays,
    entriesWithoutHours: inside.filter((e) => e.minutes === 0).length,
    netPerHour: minutes > 0 ? Math.round((net * timedPart * 60) / minutes) : null,
    netPerPackage: packages > 0 ? Math.round((net * countedPart) / packages) : null,
    timedCosts: costs * timedPart,
    costsByType,
    km,
    entries: inside.length,
    entriesWithKm: inside.filter((e) => e.km != null && e.km > 0).length,
    costPerKm: km > 0 ? Math.round(kmCosts / km) : null,
  };
}

/** The figures as the screens print them, in whole lira. The net comes from the rounded lines, so every receipt adds up. */
export function shown(s: Summary) {
  const lira = (kurus: number) => Math.round(kurus / 100) * 100;
  const gross = lira(s.gross);
  const tips = lira(s.tips);
  const costs = Object.values(s.costsByType).reduce((sum, amount) => sum + lira(amount), 0);
  return { gross, tips, income: gross + tips, costs, vat: lira(s.vat), net: gross + tips - costs };
}

export type GroupRow = { key: string; minutes: number; income: number; net: number; netPerHour: number | null };

/** A share of one entry that belongs to a group. */
type Part = { key: string; minutes: number; income: number };

/**
 * Net per hour by group. Costs are not tied to a platform, weekday, district or time of day, so each group
 * carries the costs of the entries with hours in proportion to its hours.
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
    const costShare = summary.minutes > 0 ? (summary.timedCosts * g.minutes) / summary.minutes : 0;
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
  return groupBy(summary, entries.filter(isDaily), range, (e) => whole(e, String(weekdayIndex(e.day))));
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
