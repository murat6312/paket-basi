// Editable form state for a scanned draft, and the rules for saving it.

import { addDays, type Day } from '@/lib/dates';
import { decimalToInput, kurusToInput } from '@/lib/money';

import { cleanArea } from '../ledger/areas';
import type { LedgerData, NewExpense, NewWorkEntry } from '../ledger/db';
import type { ExpenseType } from '../ledger/types';
import { type Read, readExpense, readWork } from '../ledger/validate';
import { type Draft, fold } from './parse';

export type DraftForm = {
  kind: 'gelir' | 'masraf';
  day: Day;
  platformId: number | null;
  gross: string;
  tips: string;
  packages: string;
  hours: string;
  /** Start time and kilometres: not on the screenshot, so the courier may type them as in the manual form. */
  start: string;
  km: string;
  /** District worked in; not asked for a bank payout, which may cover several districts. */
  area: string;
  type: ExpenseType;
  amount: string;
  liters: string;
  /** A bank payout: saved with PAYOUT_NOTE so it can be told apart from daily entries. */
  payout: boolean;
  /** Nothing courier-related was recognised: the courier fills it in or skips it; "save all" leaves it. */
  unsure: boolean;
};

export const PAYOUT_NOTE = 'Banka ödemesi';

/** Matches the platform name read from the photo to the courier's list ("Trendyol Go" ↔ "Trendyol"). */
export function matchPlatform(name: string | null, platforms: LedgerData['platforms']): number | null {
  if (!name) return null;
  const key = fold(name).split(' ')[0];
  return platforms.find((p) => fold(p.name).includes(key))?.id ?? null;
}

export function toForm(d: Draft, data: LedgerData, defaultPlatformId: number | null, defaultArea: string | null = null): DraftForm {
  const empty: DraftForm = {
    kind: 'gelir',
    day: d.day,
    platformId: defaultPlatformId,
    gross: '',
    tips: '',
    packages: '',
    hours: '',
    start: '',
    km: '',
    area: '',
    type: 'yakit',
    amount: '',
    liters: '',
    payout: false,
    unsure: false,
  };
  if (d.kind === 'gelir') {
    return {
      ...empty,
      platformId: matchPlatform(d.platform, data.platforms) ?? defaultPlatformId,
      gross: kurusToInput(d.gross),
      tips: d.tips ? kurusToInput(d.tips) : '',
      packages: d.packages ? String(d.packages) : '',
      hours: d.minutes ? decimalToInput(Math.round((d.minutes / 60) * 100) / 100) : '',
      area: d.payout === true ? '' : (defaultArea ?? ''),
      payout: d.payout === true,
      // An earnings screen without a readable total: the card says so and "save all" leaves it until one is typed.
      unsure: d.gross == null,
    };
  }
  if (d.kind === 'masraf') {
    return {
      ...empty,
      kind: 'masraf',
      type: d.type,
      amount: kurusToInput(d.amount),
      liters: d.liters ? decimalToInput(d.liters) : '',
    };
  }
  // Unknown: offer the amount as an expense of type "other"; the courier can flip it to income.
  return { ...empty, kind: 'masraf', type: 'diger', amount: kurusToInput(d.amount), unsure: true };
}

export type Saveable = { kind: 'gelir'; entry: NewWorkEntry } | { kind: 'masraf'; expense: NewExpense };

/** The record to save, or why it cannot be saved (missing amount, unreadable field). */
export function readForm(f: DraftForm): Read<Saveable> {
  if (f.kind === 'gelir') {
    const w = readWork(f, { multiDay: f.payout });
    if (!w.ok) return w;
    return {
      ok: true,
      value: {
        kind: 'gelir',
        entry: {
          day: f.day,
          platformId: f.platformId,
          ...w.value,
          area: f.payout ? null : cleanArea(f.area),
          startMinute: f.payout ? null : w.value.startMinute,
          note: f.payout ? PAYOUT_NOTE : null,
          source: 'foto',
        },
      },
    };
  }
  const x = readExpense(f, f.type === 'yakit');
  if (!x.ok) return x;
  return { ok: true, value: { kind: 'masraf', expense: { day: f.day, type: f.type, ...x.value, note: null, source: 'foto' } } };
}

/** null when the amount is missing or a field is unreadable. */
export function fromForm(f: DraftForm): Saveable | null {
  const r = readForm(f);
  return r.ok ? r.value : null;
}

/** True when the same income or expense is already in the ledger (the same screenshot added twice). */
export function isDuplicate(s: Saveable, data: LedgerData): boolean {
  if (s.kind === 'gelir') {
    const e = s.entry;
    return data.entries.some((x) => x.day === e.day && x.platformId === e.platformId && x.gross === e.gross);
  }
  const x = s.expense;
  return data.expenses.some((y) => y.day === x.day && y.amount === x.amount && y.type === x.type);
}

/**
 * True when an income would count the same work twice: a bank payout next to daily entries of the same
 * platform from the days before it, or a daily entry next to a later payout. Payouts usually cover a week.
 */
export function overlapsPayout(s: Saveable, data: LedgerData): boolean {
  if (s.kind !== 'gelir') return false;
  const e = s.entry;
  const isPayout = e.note === PAYOUT_NOTE;
  return data.entries.some((x) => {
    if (x.platformId !== e.platformId || (x.note === PAYOUT_NOTE) === isPayout) return false;
    const [from, to] = isPayout ? [addDays(e.day, -9), e.day] : [e.day, addDays(e.day, 9)];
    return x.day >= from && x.day <= to;
  });
}

/**
 * Duplicate and double-count flags for the cards of one batch, checked against the ledger and against each other.
 * The same image picked twice is a duplicate of the first card. A daily earning next to a bank payout of the same
 * platform in the same batch flags both, since only the courier knows which one to keep.
 * `null` stands for a card that cannot be saved yet.
 */
export function batchFlags(cards: (Saveable | null)[], data: LedgerData): { duplicate: boolean; overlap: boolean }[] {
  // The other cards of the batch as if they were already in the ledger.
  const asLedger = (others: { c: Saveable | null; i: number }[]): LedgerData => ({
    ...data,
    entries: others.flatMap(({ c, i }) => (c?.kind === 'gelir' ? [{ ...c.entry, id: -1 - i }] : [])),
    expenses: others.flatMap(({ c, i }) => (c?.kind === 'masraf' ? [{ ...c.expense, id: -1 - i }] : [])),
  });
  const all = cards.map((c, i) => ({ c, i }));
  return cards.map((c, i) => {
    if (!c) return { duplicate: false, overlap: false };
    return {
      duplicate: isDuplicate(c, data) || isDuplicate(c, asLedger(all.slice(0, i))),
      overlap: overlapsPayout(c, data) || overlapsPayout(c, asLedger(all.filter((x) => x.i !== i))),
    };
  });
}
