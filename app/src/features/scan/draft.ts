// Editable form state for a scanned draft, and the rules for saving it.

import { addDays, calendarToday, type Day, formatClock, inRange, type Range, weekOf } from '@/lib/dates';
import { decimalToInput, formatTL, kurusToInput } from '@/lib/money';

import { areaKey, areaLabels, cleanArea } from '../ledger/areas';
import type { LedgerData, NewExpense, NewWorkEntry } from '../ledger/db';
import type { ExpenseType, WorkEntry } from '../ledger/types';
import { type Read, readDay, readExpense, readWork } from '../ledger/validate';
import { type Draft, fold } from './parse';
import type { HoursDraft } from './rider';

export type DraftForm = {
  kind: 'gelir' | 'masraf';
  day: Day;
  platformId: number | null;
  /** The platform written on the photo when it is not in the courier's list: asked about, never saved under another one. */
  missingPlatform: string | null;
  /** No platform on the photo: the last one used was filled in. */
  platformGuessed: boolean;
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
  /** A platform's total for this week: saved with WEEK_NOTE for the same reason. */
  week: Range | null;
  /** The day was worked out from the weekday, because its number was unreadable. */
  dayGuessed: boolean;
  /** The saved entry this card updates: the same day read again after more deliveries. */
  replaces: WorkEntry | null;
  /** Nothing courier-related was recognised: the courier fills it in or skips it; "save all" leaves it. */
  unsure: boolean;
  /** The amount as printed: a cut-out of the photo to compare with what was read. */
  strip: string | null;
};

export const PAYOUT_NOTE = 'Banka ödemesi';
export const WEEK_NOTE = 'Haftalık toplam';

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
    missingPlatform: null,
    platformGuessed: false,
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
    week: null,
    dayGuessed: false,
    replaces: null,
    unsure: false,
    strip: d.strip ?? null,
  };
  if (d.kind === 'gelir') {
    const platformId = matchPlatform(d.platform, data.platforms);
    return {
      ...empty,
      platformId: d.platform ? platformId : defaultPlatformId,
      missingPlatform: d.platform && platformId == null ? d.platform : null,
      platformGuessed: !d.platform && defaultPlatformId != null,
      gross: kurusToInput(d.gross),
      tips: d.tips ? kurusToInput(d.tips) : '',
      packages: d.packages ? String(d.packages) : '',
      hours: d.minutes ? decimalToInput(Math.round((d.minutes / 60) * 100) / 100) : '',
      area: d.payout || d.week ? '' : (defaultArea ?? ''),
      payout: d.payout === true,
      week: d.week ?? null,
      dayGuessed: d.dayGuessed === true,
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

/** The record to save, or why it cannot be saved (missing amount, unreadable field, a day still ahead). */
export function readForm(f: DraftForm, now: Day = calendarToday()): Read<Saveable> {
  const day = readDay(f.day, now);
  if (!day.ok) return day;
  if (f.kind === 'gelir') {
    if (f.missingPlatform && f.platformId == null) {
      return { ok: false, problem: { title: 'Platform seçilmedi', message: `“${f.missingPlatform}” listende yok. Listene ekle ya da başka bir platform seç.` } };
    }
    const multiDay = f.payout || f.week != null;
    const w = readWork(f, { multiDay });
    if (!w.ok) return w;
    return {
      ok: true,
      value: {
        kind: 'gelir',
        entry: {
          day: f.day,
          platformId: f.platformId,
          ...w.value,
          area: multiDay ? null : cleanArea(f.area),
          startMinute: multiDay ? null : w.value.startMinute,
          note: f.payout ? PAYOUT_NOTE : f.week ? WEEK_NOTE : (f.replaces?.note ?? null),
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

/** False for a bank payout or a week's total, which cover several days. */
export const isDaily = (e: { note: string | null }) => e.note !== PAYOUT_NOTE && e.note !== WEEK_NOTE;

/**
 * Cards for the days of a payments list. The list shows every past day each time, so most of it is usually known:
 *   - a day already on a card of this batch (two screenshots that overlap) only fills what that card is missing;
 *   - a day saved with the same total is left out;
 *   - a day saved with another total becomes an update of that entry, keeping what the courier added to it.
 * `cards` are the income cards not saved yet; the result holds them first, then the new ones.
 */
export function addDailyCards(
  cards: DraftForm[],
  drafts: Draft[],
  data: LedgerData,
  toCard: (d: Draft) => DraftForm,
): { cards: DraftForm[]; added: DraftForm[]; known: number } {
  const current = [...cards];
  const added: DraftForm[] = [];
  let known = 0;
  for (const d of drafts) {
    const f = toCard(d);
    if (d.kind !== 'gelir' || d.week || d.gross == null) {
      added.push(f);
      continue;
    }
    const same = (x: DraftForm) => x.kind === 'gelir' && !x.payout && !x.week && x.day === f.day && x.platformId === f.platformId && x.gross === f.gross;
    const inCards = current.findIndex(same);
    const inAdded = added.findIndex(same);
    if (inCards >= 0 || inAdded >= 0) {
      const list = inCards >= 0 ? current : added;
      const i = inCards >= 0 ? inCards : inAdded;
      list[i] = { ...list[i], packages: list[i].packages || f.packages, hours: list[i].hours || f.hours, dayGuessed: list[i].dayGuessed && f.dayGuessed };
      continue;
    }
    const total = d.gross + (d.tips ?? 0);
    const saved = data.entries.filter((e) => e.day === f.day && e.platformId === f.platformId && isDaily(e));
    if (saved.length > 0 && saved.reduce((s, e) => s + e.gross + e.tips, 0) === total) {
      known++;
    } else if (saved.length === 1 && total > saved[0].tips) {
      const old = saved[0];
      added.push({
        ...f,
        replaces: old,
        // The list's figure includes the tips; the ones typed before stay apart.
        gross: d.tips ? f.gross : kurusToInput(total - old.tips),
        tips: d.tips ? f.tips : old.tips ? kurusToInput(old.tips) : '',
        packages: f.packages || (old.packages ? String(old.packages) : ''),
        hours: f.hours || hoursToInput(old.minutes),
        start: old.startMinute == null ? '' : formatClock(old.startMinute),
        km: decimalToInput(old.km),
        area: old.area ?? '',
      });
    } else {
      added.push(f);
    }
  }
  return { cards: current, added, known };
}

/** "6:45"; empty for zero. */
function hoursToInput(minutes: number): string {
  return minutes > 0 ? `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}` : '';
}

/** Where the hours of a shift history go: a card of this batch, a saved entry without hours, or nowhere yet. */
export type HoursPlan = { hours: HoursDraft; target: 'kart' } | { hours: HoursDraft; target: 'kayit'; entry: WorkEntry } | { hours: HoursDraft; target: 'var' | 'bekliyor' };

const takesHours = (f: DraftForm, h: HoursDraft, platformId: number | null) =>
  f.kind === 'gelir' && !f.payout && !f.week && f.day === h.day && f.platformId === platformId;

export function planHours(cards: DraftForm[], hours: HoursDraft[], data: LedgerData): HoursPlan[] {
  return hours.map((h) => {
    const platformId = matchPlatform(h.platform, data.platforms);
    if (cards.some((f) => takesHours(f, h, platformId))) return { hours: h, target: 'kart' };
    const saved = data.entries.filter((e) => e.day === h.day && e.platformId === platformId && isDaily(e));
    if (saved.some((e) => e.minutes > 0)) return { hours: h, target: 'var' };
    return saved.length > 0 ? { hours: h, target: 'kayit', entry: saved[0] } : { hours: h, target: 'bekliyor' };
  });
}

/** The district as the courier usually spells it, else as the platform wrote it ("Kadikoy"). */
const knownSpelling = (area: string, data: LedgerData) => areaLabels(data.entries).get(areaKey(area)) ?? area;

/** Writes the hours, start and district from a shift history onto a card of the same day and platform. */
export function fillHours(f: DraftForm, hours: HoursDraft[], data: LedgerData): DraftForm {
  const h = hours.find((x) => takesHours(f, x, matchPlatform(x.platform, data.platforms)));
  // An updated entry still carries the hours of the earlier screenshot; anything else typed on the card stays.
  if (!h || (f.hours && !f.replaces)) return f;
  return {
    ...f,
    hours: hoursToInput(h.minutes),
    start: h.startMinute == null ? f.start : formatClock(h.startMinute),
    area: h.area ? knownSpelling(h.area, data) : f.area,
  };
}

/** The saved entry completed with the hours of a shift history. */
export function withHours(e: WorkEntry, h: HoursDraft, data: LedgerData): NewWorkEntry {
  const { id: _, ...rest } = e;
  return { ...rest, minutes: h.minutes, startMinute: e.startMinute ?? h.startMinute, area: e.area ?? (h.area ? knownSpelling(h.area, data) : null) };
}

/** Checks a week's total against the daily cards and saved days of that week; null when there are none. */
export function compareWeek(week: DraftForm, cards: DraftForm[], data: LedgerData): { ok: boolean; text: string } | null {
  if (!week.week) return null;
  const range = week.week;
  const total = fromForm(week);
  if (total?.kind !== 'gelir') return null;
  const read = cards.filter((f) => f.kind === 'gelir' && !f.week && !f.payout && f.platformId === week.platformId && inRange(f.day, range)).map(fromForm);
  const fresh = read.flatMap((s) => (s?.kind === 'gelir' ? [s.entry] : []));
  const saved = data.entries.filter(
    (e) => e.platformId === week.platformId && isDaily(e) && inRange(e.day, range) && !cards.some((f) => f.replaces?.id === e.id),
  );
  const days = [...fresh, ...saved];
  if (days.length === 0) return null;
  const sum = days.reduce((s, e) => s + e.gross + e.tips, 0);
  const want = total.entry.gross + total.entry.tips;
  if (sum !== want) {
    return { ok: false, text: `Bu haftanın toplamı ${formatTL(want, true)}, günlerin toplamı ${formatTL(sum, true)}. Eksik gün varsa Ödemeler listesinin geri kalanını da ekle.` };
  }
  const packages = days.reduce((s, e) => s + e.packages, 0);
  if (total.entry.packages && packages !== total.entry.packages) {
    return { ok: false, text: `Kazanç tutuyor ama paket sayısı tutmuyor: haftada ${total.entry.packages}, günlerde ${packages}. Günlerin paket sayısına bak.` };
  }
  return { ok: true, text: 'Günlerin toplamı bu haftalık toplamla tutuyor. Bunu ayrıca kaydetmene gerek yok.' };
}

/** The highest plausible amount of one day, for a courier without records to compare with. */
const DAILY_LIMIT = { gelir: 15_000_00, masraf: 2_500_00 };
const UNUSUAL = 2.5;

/**
 * Notices a digit too many (18.500 read for 1.850): an amount far above the average day of the last month, taking the
 * other cards of the batch into account too. With fewer than three days to compare with only the implausible counts.
 * Of the expenses only fuel and meals: a repair or a tyre has no usual price. `usual` is that average, if there is one.
 */
export function unusual(s: Saveable, data: LedgerData, others: Saveable[]): { usual: number | null } | null {
  const near = (day: Day) => inRange(day, { start: addDays(record.day, -30), end: addDays(record.day, 30) });
  const record = s.kind === 'gelir' ? s.entry : s.expense;
  let amounts: number[];
  let amount: number;
  if (s.kind === 'gelir') {
    const entries = [...data.entries, ...others.flatMap((o) => (o.kind === 'gelir' ? [o.entry] : []))];
    amounts = entries.filter((e) => isDaily(e) && near(e.day)).map((e) => e.gross + e.tips);
    // A payout or a week's total stands for about seven days.
    amount = (s.entry.gross + s.entry.tips) / (isDaily(s.entry) ? 1 : 7);
  } else {
    if (s.expense.type !== 'yakit' && s.expense.type !== 'yemek') return null;
    const expenses = [...data.expenses, ...others.flatMap((o) => (o.kind === 'masraf' ? [o.expense] : []))];
    amounts = expenses.filter((x) => x.type === s.expense.type && near(x.day)).map((x) => x.amount);
    amount = s.expense.amount;
  }
  const usual = amounts.length >= 3 ? Math.round(amounts.reduce((sum, a) => sum + a, 0) / amounts.length) : null;
  return amount > (usual == null ? DAILY_LIMIT[s.kind] : usual * UNUSUAL) ? { usual } : null;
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
 * A platform's week total does the same next to that week's days or another total of the same week.
 */
export function overlapsPayout(s: Saveable, data: LedgerData): boolean {
  if (s.kind !== 'gelir') return false;
  const e = s.entry;
  const isPayout = e.note === PAYOUT_NOTE;
  return data.entries.some((x) => {
    if (x.platformId !== e.platformId) return false;
    if ((x.note === PAYOUT_NOTE) === isPayout) {
      return !isPayout && (x.note === WEEK_NOTE || e.note === WEEK_NOTE) && inRange(x.day, weekOf(e.day));
    }
    const [from, to] = isPayout ? [addDays(e.day, -9), e.day] : [e.day, addDays(e.day, 9)];
    return x.day >= from && x.day <= to;
  });
}

/**
 * Duplicate and double-count flags for the cards of one batch, checked against the ledger and against each other.
 * The same image picked twice is a duplicate of the first card. A daily earning next to a bank payout of the same
 * platform in the same batch flags both, since only the courier knows which one to keep; next to a week's total the
 * days are the better record, so only the total is flagged. An update of a saved entry is not its duplicate.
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
  const isWeek = (c: Saveable | null) => c?.kind === 'gelir' && c.entry.note === WEEK_NOTE;
  return cards.map((c, i) => {
    if (!c) return { duplicate: false, overlap: false };
    const others = all.filter((x) => x.i !== i && (isWeek(c) || !isWeek(x.c)));
    return {
      duplicate: isDuplicate(c, data) || isDuplicate(c, asLedger(all.slice(0, i))),
      overlap: overlapsPayout(c, data) || overlapsPayout(c, asLedger(others)),
    };
  });
}
