// A screenshot of a bank or wallet transaction list ("hesap hareketleri") holds many entries at once:
// platform payouts come in, fuel and service payments go out. Each relevant row becomes its own draft.

import { addDays, type Day, parseTurkishDate, toDay } from '@/lib/dates';
import { parseKurus } from '@/lib/money';

import type { ExpenseType } from '../ledger/types';
import { type Draft, type ExpenseDraft, EXPENSE_KEYWORDS, findPlatform, fold, type IncomeDraft, type OcrResult, parseScan, type Row, toRows } from './parse';
import { type HoursDraft, parseRider } from './rider';

export type ScanResult = {
  /** A bank statement, a courier app's payments, its shift history, a screen with nothing to record, or one entry. */
  kind: 'ekstre' | 'odemeler' | 'slotlar' | 'bilgi' | 'tek';
  drafts: Draft[];
  /** Statement rows that were not about courier work (groceries, transfers to people, ATM…). */
  skipped: number;
  /** From a shift history: the hours that complete the income of those days. */
  hours?: HoursDraft[];
  /** What the courier should know about this photo: a total that matched or not, or why nothing was taken. */
  message?: string;
};

const STATEMENT_WORDS = ['hesap hareket', 'hareketler', 'son islemler', 'bakiye', 'eft', 'fast', 'havale', 'harcama', 'islem tarihi', 'gelen', 'giden'];
const INCOMING_WORDS = ['gelen', 'alacak', 'yatan', 'hakedis', 'hak edis'];
const OUTGOING_WORDS = ['harcama', 'borc', 'giden', 'pos', 'kart ile', 'odemesi'];
// Monthly costs are entered once under fixed costs; taking them from the statement would count them twice.
const FIXED_TYPES: ExpenseType[] = ['bagkur', 'muhasebeci', 'oda'];

const SHORT_MONTHS = ['oca', 'sub', 'mar', 'nis', 'may', 'haz', 'tem', 'agu', 'eyl', 'eki', 'kas', 'ara'];
const DATE_RE = /\d{1,2}[./-]\d{1,2}[./-]\d{2,4}/g;
const TIME_RE = /\b\d{1,2}:\d{2}(:\d{2})?\b/g;
// OCR often reads the ₺ sign as a letter ("-E1.394,00", "B9.394,00").
const AMOUNT_RE = /([+\-−–])?\s*[₺EBtŁP]?\s*(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+,\d{1,2})\s*(?:TL|₺)?/g;
const DAY_NAME_RE = new RegExp(`\\b\\d{1,2}\\s+(${SHORT_MONTHS.join('|')})[a-z]*\\.?(\\s+\\d{4})?`);

/** "10.12.2026", "10 Aralık 2026", "10 Ara", "Bugün", "Dün". */
function rowDay(r: Row, fallback: Day): Day | null {
  const full = parseTurkishDate(r.text);
  if (full) return full;
  const m = new RegExp(`\\b(\\d{1,2})\\s+(${SHORT_MONTHS.join('|')})[a-z]*\\.?(?:\\s+(\\d{4}))?`).exec(r.folded);
  if (m) {
    const year = m[3] ? Number(m[3]) : Number(fallback.slice(0, 4));
    const d = new Date(year, SHORT_MONTHS.indexOf(m[2]), Number(m[1]));
    // "10 Ara" seen in January belongs to the previous year.
    if (!m[3] && toDay(d) > fallback) d.setFullYear(year - 1);
    return toDay(d);
  }
  if (/^\s*bugun\b/.test(r.folded)) return fallback;
  if (/^\s*dun\b/.test(r.folded)) return addDays(fallback, -1);
  return null;
}

/**
 * A day heading holds only the day ("9 Aralık 2026", "Dün"). A line with more on it ("08.12.2026 10:15",
 * "21 Mart -13:2^" where OCR broke the time) is the date of the transaction above it.
 */
function isSubLine(r: Row): boolean {
  const rest = r.folded.replace(DATE_RE, ' ').replace(DAY_NAME_RE, ' ').replace(/^\s*(bugun|dun)\b/, ' ');
  return /[a-z0-9]/.test(rest);
}

/** The transaction amount on a row: the signed one, else the first; a lone balance is not a transaction. */
function rowAmount(r: Row): { amount: number; sign: 1 | -1 | 0 } | null {
  const clean = r.text.replace(DATE_RE, ' ').replace(TIME_RE, ' ');
  const found = [...clean.matchAll(AMOUNT_RE)].map((m) => ({ sign: m[1] ? (m[1] === '+' ? 1 : -1) : 0, amount: parseKurus(m[2]) }));
  const valid = found.filter((f): f is { sign: 0 | 1 | -1; amount: number } => f.amount != null && f.amount > 0);
  if (valid.length === 0) return null;
  if (valid.length === 1 && r.folded.includes('bakiye')) return null;
  const pick = valid.find((f) => f.sign !== 0) ?? valid[0];
  return { amount: pick.amount, sign: pick.sign as 1 | -1 | 0 };
}

const has = (r: Row, words: string[]) => words.some((w) => r.folded.includes(w));

const AMOUNT_ONLY = /^[+\-−–]?\s*₺?\s*[\d.,]+\s*(TL|₺)?$/;

/**
 * Bank apps centre the amount vertically next to a two-line description ("OPET KADIKOY" over "Kartlı harcama"),
 * so OCR reads it as a row of its own. Each amount-only row is joined with the text rows it overlaps.
 */
export function mergeAmountRows(rows: Row[], fallback: Day): Row[] {
  const used = new Set<number>();
  const merged: Row[] = [];
  rows.forEach((r, i) => {
    if (used.has(i)) return;
    if (!AMOUNT_ONLY.test(r.text.trim())) return;
    const pad = (r.bottom - r.top) * 0.6;
    const parts = rows
      .map((o, j) => ({ o, j }))
      .filter(({ o, j }) => j !== i && !used.has(j) && !AMOUNT_ONLY.test(o.text.trim()) && o.bottom >= r.top - pad && o.top <= r.bottom + pad)
      // A day heading is not part of a transaction.
      .filter(({ o }) => !(rowDay(o, fallback) && !isSubLine(o)));
    if (parts.length === 0) return;
    for (const { j } of parts) used.add(j);
    used.add(i);
    const text = [...parts.map(({ o }) => o.text), r.text].join(' ');
    merged.push({ text, folded: fold(text), top: Math.min(r.top, ...parts.map(({ o }) => o.top)), bottom: Math.max(r.bottom, ...parts.map(({ o }) => o.bottom)) });
  });
  return [...rows.filter((_, i) => !used.has(i)), ...merged].sort((a, b) => a.top - b.top);
}

function looksLikeStatement(rows: Row[]): boolean {
  if (rows.some((r) => has(r, ['topkdv', 'fis no', 'z no']))) return false;
  const signed = rows.filter((r) => rowAmount(r)?.sign).length;
  const withAmount = rows.filter((r) => rowAmount(r)).length;
  const statementWords = rows.filter((r) => has(r, STATEMENT_WORDS)).length;
  return withAmount >= 2 && (signed >= 2 || statementWords >= 2);
}

export function parseStatement(rows: Row[], fallbackDay: Day): { drafts: Draft[]; skipped: number } {
  const drafts: Draft[] = [];
  let skipped = 0;
  let current: Day = fallbackDay;
  let last: { draft: Draft | null; dated: boolean } | null = null;

  for (const r of rows) {
    const day = rowDay(r, fallbackDay);
    const money = rowAmount(r);
    if (!money) {
      // A date with a clock time under a transaction belongs to it ("08.12.2026 10:15");
      // a plain day ("9 Aralık 2026", "Dün") heads the rows that follow.
      if (day && last && !last.dated && isSubLine(r)) {
        if (last.draft) last.draft.day = day;
        last.dated = true;
      } else if (day) {
        current = day;
      }
      continue;
    }
    const txDay = day ?? current;
    const platform = findPlatform(r.text);
    const expenseType = EXPENSE_KEYWORDS.find(([, words]) => words.some((w) => ` ${r.folded} `.includes(w)))?.[0] ?? null;
    const incoming = money.sign === 1 || (money.sign === 0 && has(r, INCOMING_WORDS));
    const outgoing = money.sign === -1 || (money.sign === 0 && has(r, OUTGOING_WORDS));

    let draft: Draft | null = null;
    // A payment TO a platform (a food order) is not income, so a platform row must not be outgoing.
    if (platform && !outgoing) {
      draft = { kind: 'gelir', day: txDay, platform, gross: money.amount, tips: null, packages: null, minutes: null, payout: true } satisfies IncomeDraft;
    } else if (expenseType && !incoming && !FIXED_TYPES.includes(expenseType)) {
      draft = { kind: 'masraf', day: txDay, type: expenseType, amount: money.amount, liters: null } satisfies ExpenseDraft;
    } else {
      skipped++;
    }
    if (draft) drafts.push(draft);
    last = { draft, dated: day != null };
  }
  return { drafts, skipped };
}

/** Entry point for a photo: a statement or a payments list yields several drafts, anything else one or none. */
export function scanPhoto(ocr: OcrResult, photoDay: Day, workDay: Day = photoDay): ScanResult {
  const plain = toRows(ocr);
  const rider = parseRider(plain, photoDay);
  if (rider?.kind === 'odemeler') return { kind: 'odemeler', drafts: rider.drafts, skipped: 0, message: rider.message ?? undefined };
  if (rider?.kind === 'slotlar') return { kind: 'slotlar', drafts: [], skipped: 0, hours: rider.hours };
  if (rider?.kind === 'bilgi') return { kind: 'bilgi', drafts: [], skipped: 0, message: rider.message };

  const rows = mergeAmountRows(plain, photoDay);
  if (looksLikeStatement(rows)) {
    const { drafts, skipped } = parseStatement(rows, photoDay);
    if (drafts.length > 0) return { kind: 'ekstre', drafts, skipped };
  }
  return { kind: 'tek', drafts: [parseScan(ocr, photoDay, workDay)], skipped: 0 };
}
