import type { Day } from '@/lib/dates';

export type Source = 'elle' | 'foto';

export type Platform = {
  id: number;
  name: string;
  color: string;
  active: boolean;
};

/** One shift (or one day) on one platform. Money in kuruş. */
export type WorkEntry = {
  id: number;
  day: Day;
  platformId: number | null;
  minutes: number;
  packages: number;
  gross: number;
  tips: number;
  km: number | null;
  /** District (ilçe) worked in, as the courier typed it; null when not given. */
  area: string | null;
  /** When the shift started, in minutes after midnight (0–1439); null when not given. */
  startMinute: number | null;
  note: string | null;
  source: Source;
};

export const EXPENSE_TYPES = [
  'yakit',
  'motor',
  'bakim',
  'lastik',
  'sigorta',
  'mtv',
  'yol',
  'ekipman',
  'ceza',
  'yemek',
  'telefon',
  'muhasebeci',
  'bagkur',
  'oda',
  'kdv',
  'vergi',
  'diger',
] as const;
export type ExpenseType = (typeof EXPENSE_TYPES)[number];

export const EXPENSE_LABELS: Record<ExpenseType, string> = {
  yakit: 'Yakıt',
  motor: 'Motor kirası, taksiti',
  bakim: 'Bakım',
  lastik: 'Lastik',
  sigorta: 'Sigorta',
  mtv: 'MTV, muayene',
  yol: 'HGS, otopark',
  ekipman: 'Ekipman',
  ceza: 'Ceza',
  yemek: 'Yemek',
  telefon: 'Telefon',
  muhasebeci: 'Muhasebeci',
  bagkur: 'Bağ-Kur',
  oda: 'Oda aidatı',
  kdv: 'KDV',
  vergi: 'Gelir vergisi',
  diger: 'Diğer',
};

export type Expense = {
  id: number;
  day: Day;
  type: ExpenseType;
  amount: number;
  liters: number | null;
  note: string | null;
  source: Source;
};

/** What a cost is called in lists: an "other" cost goes by the name the courier gave it. */
export const costName = (x: { type: ExpenseType; note: string | null }): string => (x.type === 'diger' && x.note) || EXPENSE_LABELS[x.type];

/** A fixed cost that repeats every month from `startMonth` ("2026-12") until `endMonth` (inclusive) or forever. */
export type RecurringExpense = {
  id: number;
  type: ExpenseType;
  amount: number;
  startMonth: string;
  endMonth: string | null;
  /** The name of an "other" payment. */
  note: string | null;
};
