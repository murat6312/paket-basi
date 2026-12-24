// Turns text read from a photo (an earnings screenshot or a receipt) into a draft entry.
// Pure functions: the OCR itself lives in modules/text-reader.

import { type Day, parseTurkishDate, type Range, toDay } from '@/lib/dates';
import { parseKurus } from '@/lib/money';

import type { ExpenseType } from '../ledger/types';

/** `angle`: tilt of the line in degrees, clockwise; missing in results saved before the reader reported it. */
export type OcrLine = { text: string; x: number; y: number; w: number; h: number; angle?: number };
export type OcrResult = { width: number; height: number; lines: OcrLine[] };

export type IncomeDraft = {
  kind: 'gelir';
  day: Day;
  platform: string | null;
  gross: number | null;
  tips: number | null;
  packages: number | null;
  minutes: number | null;
  /** A bank payout that may cover several days of work. */
  payout?: boolean;
  /** A platform's total for a whole week; `day` is then the last day it covers. */
  week?: Range;
  /** The day of the month was unreadable and was worked out from the weekday next to it. */
  dayGuessed?: boolean;
};
export type ExpenseDraft = {
  kind: 'masraf';
  day: Day;
  type: ExpenseType;
  amount: number | null;
  liters: number | null;
};
export type UnknownDraft = { kind: 'bilinmiyor'; day: Day; amount: number | null };
/** `strip`: the amount cut out of the photo (`withStrips`). */
export type Draft = (IncomeDraft | ExpenseDraft | UnknownDraft) & { strip?: string };

/** Lowercase, Turkish letters folded to ASCII, so OCR that drops a cedilla still matches. */
export function fold(s: string): string {
  return s
    .replace(/İ/g, 'i')
    .replace(/I/g, 'ı')
    .toLowerCase()
    .replace(/[ıİ]/g, 'i')
    .replace(/ş/g, 's')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/\s+/g, ' ');
}

/** A visual row; top and bottom are the pixel extent of its lines. */
export type Row = { text: string; folded: string; top: number; bottom: number };

/**
 * Turns a tilted photo (a receipt, or another phone's screen, held at an angle) upright, so a label on the left and
 * its value on the right get the same height again. The tilt is the median over the lines, each weighted by its width.
 */
export function levelLines(ocr: OcrResult): OcrLine[] {
  const tilted = ocr.lines.filter((l) => l.angle != null).sort((a, b) => a.angle! - b.angle!);
  const half = tilted.reduce((sum, l) => sum + l.w, 0) / 2;
  let seen = 0;
  const tilt = tilted.find((l) => (seen += l.w) >= half)?.angle ?? 0;
  if (Math.abs(tilt) < 0.3 || Math.abs(tilt) > 20) return ocr.lines;
  const cos = Math.cos((tilt * Math.PI) / 180);
  const sin = Math.sin((tilt * Math.PI) / 180);
  return ocr.lines.map((l) => {
    const cx = l.x + l.w / 2;
    const cy = l.y + l.h / 2;
    // The upright box around a tilted line is taller and wider than the line itself.
    const spread = cos * cos - sin * sin;
    const h = Math.max(l.h * 0.4, (l.h * cos - l.w * Math.abs(sin)) / spread);
    const w = Math.max(l.w * 0.4, (l.w * cos - l.h * Math.abs(sin)) / spread);
    return { ...l, x: cx * cos + cy * sin - w / 2, y: cy * cos - cx * sin - h / 2, w, h, angle: 0 };
  });
}

/** Groups OCR lines that sit on the same visual row (label left, value right) and orders them top to bottom. */
export function toRows(ocr: OcrResult): Row[] {
  const lines = levelLines(ocr)
    .filter((l) => l.text.trim())
    .sort((a, b) => a.y + a.h / 2 - (b.y + b.h / 2));
  const rows: { cy: number; h: number; items: OcrLine[] }[] = [];
  for (const l of lines) {
    const cy = l.y + l.h / 2;
    const row = rows.find((r) => Math.abs(r.cy - cy) < Math.min(r.h, l.h) * 0.5);
    if (row) row.items.push(l);
    else rows.push({ cy, h: l.h, items: [l] });
  }
  return rows.map((r) => {
    const text = r.items
      .sort((a, b) => a.x - b.x)
      .map((i) => i.text.trim())
      .join(' ');
    const top = Math.min(...r.items.map((i) => i.y));
    const bottom = Math.max(...r.items.map((i) => i.y + i.h));
    return { text, folded: fold(text), top, bottom };
  });
}

const DATE_OR_TIME = /\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\b\d{1,2}:\d{2}(:\d{2})?\b/g;
// "1.234,56", "234,5", "₺1.234", "1.234 TL", "*1.234,56"
const MONEY =
  /(?:₺\s*|\*\s*)?(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+,\d{1,2})(?:\s*(?:TL|₺))?|₺\s*(\d+)|(\d+)\s*(?:TL|₺)/g;

/** Money amounts in a line, in kuruş, left to right. Dates and clock times are skipped. */
export function amountsIn(text: string): number[] {
  const clean = text
    .replace(DATE_OR_TIME, ' ')
    // The iPhone reads ₺ as $ or € now and then.
    .replace(/[$€](?=\s?\d)/g, '₺')
    .replace(/(\d)\s+(\d{3}[,.])/g, '$1.$2')
    // OCR sometimes puts a space after the decimal comma ("1.012, 40").
    .replace(/(\d),\s(\d{2})(?!\d)/g, '$1,$2');
  const out: number[] = [];
  for (const m of clean.matchAll(MONEY)) {
    const raw = m[1] ?? m[2] ?? m[3];
    const v = parseKurus(raw);
    if (v != null && v > 0) out.push(v);
  }
  return out;
}

/** Value for a label: last amount on the label's row, else the first amount on the next row. */
function amountFor(rows: Row[], match: (r: Row) => boolean): number | null {
  for (let i = 0; i < rows.length; i++) {
    if (!match(rows[i])) continue;
    const here = amountsIn(rows[i].text);
    if (here.length) return here[here.length - 1];
    const next = rows[i + 1] ? amountsIn(rows[i + 1].text) : [];
    if (next.length) return next[0];
  }
  return null;
}

const has = (r: Row, ...words: string[]) => words.some((w) => r.folded.includes(w));

// Words that only a printed receipt carries. "KDV" alone also appears in ads, so it needs a TOPLAM row too.
const RECEIPT_WORDS = ['topkdv', 'fis no', 'z no', 'eku', 'vkn', 'vergi dairesi', 'mersis'];
// Words of a courier earnings screen. Weaker words ("paket", "bonus") also appear in bank and wallet apps.
const EARNING_WORDS = ['kazanc', 'hakedis', 'bahsis', 'siparis', 'teslimat'];
// Banking and investing screens (checked on 133 real bank-app store screenshots): never courier income.
const NOT_COURIER_WORDS = ['cashback', 'nakit iade', 'faiz', 'getiri', 'yatirim', 'portfoy', 'kredi', 'limit', 'ekstre', 'borc', 'hisse', 'doviz', 'altin', 'fatura'];

export const PLATFORMS: [string, string][] = [
  ['trendyol', 'Trendyol Go'],
  ['yemeksepeti', 'Yemeksepeti'],
  ['getir', 'Getir'],
  ['migros', 'Migros Hemen'],
  ['hepsijet', 'HepsiJet'],
  ['uber', 'Uber'],
  // Bank statements show the payer's legal name, often with spaces ("YEMEK SEPETI ELEKTRONIK").
  ['yemek sepeti', 'Yemeksepeti'],
  ['banabi', 'Banabikurye'],
  ['fiyuu', 'Fiyuu'],
  ['vigo', 'Vigo'],
  ['scotty', 'Scotty'],
  ['paket taxi', 'Paket Taxi'],
];

/**
 * "getir" is also the verb "bring" ("İşlemlerimden getir" in a bank app). It names the platform only as a word of
 * its own written with a capital ("Getir", "GETİR PERAKENDE") and not after a word ending in "-den/-dan" ("from"),
 * or alone on its line, as the lowercase logo is.
 */
function namesGetir(line: string): boolean {
  const words = line.split(/[^A-Za-zÇĞİÖŞÜçğıöşü]+/).filter(Boolean);
  if (words.length === 1 && fold(words[0]) === 'getir') return true;
  return words.some((w, i) => /^(Getir|GET[İI]R)$/.test(w) && !(i > 0 && /[dt][ae]n$/.test(fold(words[i - 1]))));
}

/** Platform named in one line of text, matched at a word start; "getiri" (investment return) is not Getir. */
export function findPlatform(line: string): string | null {
  const folded = fold(line);
  for (const [key, name] of PLATFORMS) {
    if (key === 'getir' ? namesGetir(line) : new RegExp(`(^|[^a-z])${key}`).test(folded)) return name;
  }
  return null;
}

export const EXPENSE_KEYWORDS: [ExpenseType, string[]][] = [
  ['yakit', ['benzin', 'kursunsuz', 'motorin', 'akaryakit', 'lpg', 'opet', 'shell', 'petrol ofisi', 'aytemiz', 'lukoil', 'yakit', 'total oil', ' bp ']],
  ['lastik', ['lastik']],
  ['bakim', ['bakim', 'servis', 'yag degisim', 'motor yagi', 'zincir', 'balata', 'fren', 'aku', 'tamir', 'yedek parca']],
  ['sigorta', ['sigorta', 'police', 'kasko']],
  ['mtv', ['muayene', 'tuvturk', 'tasitlar vergisi']],
  ['yol', ['hgs', 'otopark', 'ispark']],
  ['ceza', ['ceza', 'idari para']],
  ['telefon', ['turkcell', 'vodafone', 'turk telekom', 'hat faturasi']],
  ['muhasebeci', ['muhasebe', 'mali musavir', 'musavirlik']],
  ['oda', ['esnaf odasi', 'sanatkarlar odasi', 'aidat']],
  ['ekipman', [' kask ', 'eldiven', 'yagmurluk']],
  ['yemek', ['restoran', 'lokanta', 'kafe', 'cafe', 'doner', 'burger', 'pide', 'kebap', 'yemek']],
];

const MONTHS = ['ocak', 'subat', 'mart', 'nisan', 'mayis', 'haziran', 'temmuz', 'agustos', 'eylul', 'ekim', 'kasim', 'aralik'];

/**
 * "10.12.2026", or "10 Aralık 2026" / "10 Aralık". Nothing on a photo happened after it was taken (`photoDay`): a date
 * without a year that would lie ahead belongs to the year before, and a full date ahead is something else on the paper.
 */
export function findDay(rows: Row[], photoDay: Day): Day | null {
  for (const r of rows) {
    const d = parseTurkishDate(r.text);
    if (d && d <= photoDay) return d;
  }
  const monthAlt = MONTHS.join('|');
  const re = new RegExp(`\\b(\\d{1,2})\\s+(${monthAlt})[a-z]*(?:\\s+(\\d{4}))?`);
  const photoYear = Number(photoDay.slice(0, 4));
  for (const r of rows) {
    const m = re.exec(r.folded);
    if (!m) continue;
    for (const year of m[3] ? [Number(m[3])] : [photoYear, photoYear - 1]) {
      const date = new Date(year, MONTHS.indexOf(m[2]), Number(m[1]));
      if (date.getDate() === Number(m[1]) && toDay(date) <= photoDay) return toDay(date);
    }
  }
  return null;
}

function findLiters(rows: Row[]): number | null {
  for (const r of rows) {
    // The iPhone reads the "LT" of a receipt as "LI" or "IT".
    const m = /(\d{1,3}[,.]\d{1,3})\s*(?:lt|ltr|litre|li|it|l)\b/.exec(r.folded) ?? /(?:lt|litre|miktar)\s*:?\s*(\d{1,3}[,.]\d{1,3})/.exec(r.folded);
    if (m) {
      const v = Number(m[1].replace(',', '.'));
      if (v > 0 && v < 200) return v;
    }
  }
  return null;
}

function findMinutes(rows: Row[]): number | null {
  const labelled = (r: Row) => has(r, 'calisma', 'cevrimici', 'online', 'aktif', 'sure', 'vardiya', 'mesai');
  for (const r of rows) {
    // "10.12.2026" on a shift row must not read as 10:12.
    const t = r.folded.replace(/\d{1,2}[./-]\d{1,2}[./-]\d{2,4}/g, ' ');
    let m = /(\d{1,2})\s*(?:sa|saat|s)\.?\s*(\d{1,2})\s*(?:dk|dakika|d)\b/.exec(t);
    if (m) return Number(m[1]) * 60 + Number(m[2]);
    if (!labelled(r)) continue;
    m = /\b(\d{1,2})[:.](\d{2})\b/.exec(t);
    if (m) return Number(m[1]) * 60 + Number(m[2]);
    m = /(\d{1,2}(?:[.,]\d{1,2})?)\s*(?:saat|sa)\b/.exec(t);
    if (m) return Math.round(Number(m[1].replace(',', '.')) * 60);
    m = /(\d{1,3})\s*(?:dk|dakika)\b/.exec(t);
    if (m) return Number(m[1]);
  }
  return null;
}

function findPackages(rows: Row[]): number | null {
  for (const r of rows) {
    if (!has(r, 'siparis', 'teslimat', 'paket', 'gorev')) continue;
    if (has(r, 'ucret', 'kazanc', 'tutar') && amountsIn(r.text).length) continue;
    const withoutMoney = r.text.replace(MONEY, ' ').replace(DATE_OR_TIME, ' ');
    const m = /\b(\d{1,3})\b/.exec(withoutMoney);
    if (m && Number(m[1]) > 0) return Number(m[1]);
  }
  return null;
}

const withoutFirstDigit = (amount: number) => Number(String(amount).slice(1));

function parseIncome(rows: Row[], day: Day): IncomeDraft {
  const platform = rows.map((r) => findPlatform(r.text)).find((p) => p != null) ?? null;
  let tips = amountFor(rows, (r) => has(r, 'bahsis', 'tip'));
  // "Ortalama saatlik kazanç" is an hourly average, not the day's earnings; the label may wrap over two rows.
  const average = (r: Row | undefined) => r != null && has(r, 'ortalama', 'saatlik');
  const notTip = (r: Row) => !has(r, 'bahsis') && !average(r) && !average(rows[rows.indexOf(r) - 1]);
  let gross: number | null = null;
  let fromTotal = false;
  for (const label of ['toplam kazanc', 'toplam hakedis', 'net kazanc', 'kazanc', 'hakedis', 'toplam tutar', 'toplam']) {
    gross = amountFor(rows, (r) => notTip(r) && r.folded.includes(label));
    if (gross != null) {
      fromTotal = label.startsWith('toplam');
      break;
    }
  }
  // A platform total usually includes the tip; when the listed parts add up to it, keep the tip apart.
  // "₺80,00" can be read as "680,00", so the sum is also tried without the first digit of the tip or of the total.
  if (gross != null && fromTotal && tips) {
    const parts = rows.filter((r) => !r.folded.includes('toplam')).flatMap((r) => amountsIn(r.text));
    const others = parts.reduce((s, v) => s + v, 0) - tips;
    const readings = [
      { total: gross, tip: tips },
      { total: gross, tip: withoutFirstDigit(tips) },
      { total: withoutFirstDigit(gross), tip: tips },
    ];
    const match = readings.find((x) => Math.abs(others + x.tip - x.total) <= 100);
    if (match) {
      tips = match.tip;
      gross = match.total - match.tip;
    }
  }
  return { kind: 'gelir', day, platform, gross, tips, packages: findPackages(rows), minutes: findMinutes(rows) };
}

function parseExpense(rows: Row[], day: Day): ExpenseDraft {
  const all = ` ${rows.map((r) => r.folded).join(' ')} `;
  const type = EXPENSE_KEYWORDS.find(([, words]) => words.some((w) => all.includes(w)))?.[0] ?? 'diger';
  let amount = null as number | null;
  for (const r of rows) {
    if (!r.folded.includes('top') || has(r, 'kdv', 'ara top')) continue;
    const v = amountsIn(r.text).at(-1);
    if (v != null && (amount == null || v > amount)) amount = v;
  }
  if (amount == null) {
    const totalRow = rows.findIndex((r) => /\btop(lam)?\b/.test(r.folded) && !has(r, 'kdv'));
    amount = totalRow >= 0 ? (amountsIn(rows[totalRow + 1]?.text ?? '')[0] ?? null) : null;
  }
  if (amount == null) amount = Math.max(0, ...rows.flatMap((r) => amountsIn(r.text))) || null;
  return { kind: 'masraf', day, type, amount, liters: type === 'yakit' ? findLiters(rows) : null };
}

/**
 * `photoDay`: the day on the calendar when the photo was taken; a date written on it is read against that.
 * `workDay`: the day it belongs to when no date is written on it, which after midnight is the evening before.
 */
export function parseScan(ocr: OcrResult, photoDay: Day, workDay: Day = photoDay): Draft {
  const rows = toRows(ocr);
  const day = findDay(rows, photoDay) ?? workDay;
  const any = (words: string[]) => rows.some((r) => words.some((w) => r.folded.includes(w)));
  const receipt = any(RECEIPT_WORDS) || (any(['kdv']) && any(['toplam']));
  const platformNamed = rows.some((r) => findPlatform(r.text) != null);
  if (!receipt && (platformNamed || (any(EARNING_WORDS) && !any(NOT_COURIER_WORDS)))) {
    const income = parseIncome(rows, day);
    // A word like "kazanç" alone is weak: without a platform name and an amount it is some other screen.
    if (income.gross == null && !platformNamed) return { kind: 'bilinmiyor', day, amount: null };
    return income;
  }
  if (receipt) return parseExpense(rows, day);
  // Anything else (a bank dashboard, a wrong photo) gets no guessed amount: a wrong number would be saved silently.
  return { kind: 'bilinmiyor', day, amount: null };
}

/** When the photo was taken: "Screenshot_20261210-153012.png" or EXIF "2026:12:10 15:30:12". Noon when only the day is known. */
export function takenAt(fileName: string | null | undefined, exifDate: string | null | undefined): Date | null {
  const m =
    /(20\d{2})[-_:]?(\d{2})[-_:]?(\d{2})(?:[ T](\d{2}):(\d{2}))?/.exec(exifDate ?? '') ??
    /(20\d{2})[-_]?(\d{2})[-_]?(\d{2})(?:[-_](\d{2})-?(\d{2}))?/.exec(fileName ?? '');
  if (!m) return null;
  const [year, month, day] = m.slice(1, 4).map(Number);
  const date = new Date(year, month - 1, day, Number(m[4] ?? 12), Number(m[5] ?? 0));
  return date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}

/** A piece of the photo, in its pixels. */
export type Box = { x: number; y: number; w: number; h: number };

/** Where the first of these amounts that is printed stands, with some room around it, to compare with what was read. */
export function amountBox(ocr: OcrResult, amounts: number[]): Box | null {
  const line = amounts.map((a) => ocr.lines.find((l) => amountsIn(l.text).includes(a))).find((l) => l != null);
  if (!line) return null;
  const h = Math.min(line.h * 2, ocr.height);
  const w = Math.min(Math.max(line.w * 1.15, h * 7), ocr.width);
  const at = (centre: number, size: number, whole: number) => Math.round(Math.max(0, Math.min(centre - size / 2, whole - size)));
  return { x: at(line.x + line.w / 2, w, ocr.width), y: at(line.y + line.h / 2, h, ocr.height), w: Math.floor(w), h: Math.floor(h) };
}
