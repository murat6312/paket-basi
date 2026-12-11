// Editable form state for a scanned draft, and the rules for saving it.

import { addDays, type Day } from '@/lib/dates';
import { kurusToInput, parseDecimal, parseKurus } from '@/lib/money';

import { cleanArea } from '../ledger/areas';
import type { LedgerData, NewExpense, NewWorkEntry } from '../ledger/db';
import type { ExpenseType } from '../ledger/types';
import { type Draft, fold } from './parse';

export type DraftForm = {
  kind: 'gelir' | 'masraf';
  day: Day;
  platformId: number | null;
  gross: string;
  tips: string;
  packages: string;
  hours: string;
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
      hours: d.minutes ? String(Math.round((d.minutes / 60) * 100) / 100).replace('.', ',') : '',
      area: d.payout === true ? '' : (defaultArea ?? ''),
      payout: d.payout === true,
    };
  }
  if (d.kind === 'masraf') {
    return {
      ...empty,
      kind: 'masraf',
      type: d.type,
      amount: kurusToInput(d.amount),
      liters: d.liters ? String(d.liters).replace('.', ',') : '',
    };
  }
  // Unknown: offer the amount as an expense of type "other"; the courier can flip it to income.
  return { ...empty, kind: 'masraf', type: 'diger', amount: kurusToInput(d.amount), unsure: true };
}

export type Saveable = { kind: 'gelir'; entry: NewWorkEntry } | { kind: 'masraf'; expense: NewExpense };

/** null when the amount is missing or unreadable. */
export function fromForm(f: DraftForm): Saveable | null {
  if (f.kind === 'gelir') {
    const gross = parseKurus(f.gross);
    if (gross == null) return null;
    return {
      kind: 'gelir',
      entry: {
        day: f.day,
        platformId: f.platformId,
        gross,
        tips: parseKurus(f.tips) ?? 0,
        packages: Number.parseInt(f.packages, 10) || 0,
        minutes: Math.round((parseDecimal(f.hours) ?? 0) * 60),
        km: null,
        area: f.payout ? null : cleanArea(f.area),
        startMinute: null,
        note: f.payout ? PAYOUT_NOTE : null,
        source: 'foto',
      },
    };
  }
  const amount = parseKurus(f.amount);
  if (amount == null) return null;
  return {
    kind: 'masraf',
    expense: {
      day: f.day,
      type: f.type,
      amount,
      liters: f.type === 'yakit' ? parseDecimal(f.liters) : null,
      note: null,
      source: 'foto',
    },
  };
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
