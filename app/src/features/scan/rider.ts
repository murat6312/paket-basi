// Screens of Yemeksepeti's courier app, whose layout was learned from real screens (December 2026).
// The screens never show the platform's name, so they are recognised by their words:
//   "Ödemeler" (payments)       one row per day: date and weekday, amount, "20 sipariş tamamlandı"
//   a week or a day opened      "Toplam kazanç", "Ücretler", "Bahşiş", "Çevrimiçi süre", "36 sipariş tamamlandı"
//   "Slotlar › Geçmiş"          the shifts worked: "Pazartesi 14/12/2026 · 2 Slotlar (6h 45m)", "17:26 – 20:49"
//   everything else             menu, map, profile, open shifts: nothing to record

import { addDays, type Day, formatDayShort, inRange, parseClock, parseTurkishDate, type Range, toDay, weekdayIndex } from '@/lib/dates';
import { formatTL } from '@/lib/money';

import { amountsIn, type IncomeDraft, type Row } from './parse';

const PLATFORM = 'Yemeksepeti';

/** Hours worked on a day, from the shift history. They complete that day's income and are never saved alone. */
export type HoursDraft = { day: Day; platform: string; minutes: number; startMinute: number | null; area: string | null };

export type RiderScan =
  | { kind: 'odemeler'; drafts: IncomeDraft[]; message: string | null }
  | { kind: 'slotlar'; hours: HoursDraft[] }
  | { kind: 'bilgi'; message: string };

const MONTHS = ['oca', 'sub', 'mar', 'nis', 'may', 'haz', 'tem', 'agu', 'eyl', 'eki', 'kas', 'ara'];
const DAYS = ['pzt', 'sal', 'car', 'per', 'cum', 'cmt', 'paz'];
const FULL_DAYS = ['pazartesi', 'sali', 'carsamba', 'persembe', 'cuma', 'cumartesi', 'pazar'];
// "15 Ara Sal", also as OCR reads it when letters touch or a digit is lost: "15 AraSal", "oAra Per".
const DAY_LABEL = new RegExp(`(\\w{0,2})\\s*(${MONTHS.join('|')})\\s*(${DAYS.join('|')})\\b`, 'g');
// "tamamlandı" also comes out as "tamarnlandı".
const DELIVERED = /siparis\s+tama/;
const ORDERS = /(\d{1,3})\s*\W?\s*siparis\s+tama/;
const ONLINE = /(\d{1,3})\s*saat(?:\s*(\d{1,2})\s*dk)?/;

type Label = { day: Day; guessed: boolean };

/**
 * The date behind "15 Ara Sal", at or before `latest`. The weekday checks the number: when they disagree or the
 * number is unreadable, the closest earlier day of that weekday in that month is taken and marked as guessed.
 */
function resolveDay(digits: string, month: string, weekday: string, latest: Day, before: Day | null): Label | null {
  const read = digits.replace(/o/g, '0').replace(/[il]/g, '1');
  const m = MONTHS.indexOf(month);
  const wd = DAYS.indexOf(weekday);
  const year = Number(latest.slice(0, 4));
  for (const y of [year, year - 1]) {
    const exact = /^\d{1,2}$/.test(read) ? toDay(new Date(y, m, Number(read))) : null;
    if (exact && Number(exact.slice(5, 7)) === m + 1 && weekdayIndex(exact) === wd && exact <= latest) return { day: exact, guessed: false };
    const from = before && before <= latest ? addDays(before, -1) : latest;
    const monthEnd = toDay(new Date(y, m + 1, 0));
    for (let d = from < monthEnd ? from : monthEnd; Number(d.slice(5, 7)) === m + 1 && Number(d.slice(0, 4)) === y; d = addDays(d, -1)) {
      if (weekdayIndex(d) === wd) return { day: d, guessed: true };
    }
  }
  return null;
}

/** Labels on a row: one is a day, two are the ends of a week ("14 Ara Pzt - 20 Ara Paz"). */
function labelsOn(r: Row): RegExpMatchArray[] {
  return [...r.folded.matchAll(DAY_LABEL)];
}

function weekOn(r: Row, photoDay: Day): Range | null {
  const [a, b] = labelsOn(r);
  if (!a || !b) return null;
  // The running week ends after the photo was taken.
  const end = resolveDay(b[1], b[2], b[3], addDays(photoDay, 6), null);
  return end ? { start: addDays(end.day, -6), end: end.day } : null;
}

const orders = (r: Row) => {
  const m = ORDERS.exec(r.folded);
  return m ? Number(m[1]) : null;
};

/** The payments list. A day cut off at the edge of the screen has no date or no amount and is left out or left empty. */
function parseDays(rows: Row[], photoDay: Day): IncomeDraft[] {
  const drafts: IncomeDraft[] = [];
  let open: IncomeDraft | null = null;
  for (const r of rows) {
    const labels = labelsOn(r);
    if (labels.length === 1) {
      const [, digits, month, weekday] = labels[0];
      const label = resolveDay(digits, month, weekday, photoDay, drafts.at(-1)?.day ?? null);
      open = label && {
        kind: 'gelir',
        day: label.day,
        platform: PLATFORM,
        gross: amountsIn(r.text).at(-1) ?? null,
        tips: null,
        packages: null,
        minutes: null,
        ...(label.guessed ? { dayGuessed: true } : {}),
      };
      if (open) drafts.push(open);
      continue;
    }
    if (labels.length > 1 || r.folded.includes('gecmis aktivite')) open = null;
    if (!open) continue;
    open.gross ??= amountsIn(r.text)[0] ?? null;
    if (orders(r) != null) {
      open.packages = orders(r);
      open = null;
    }
  }
  return drafts;
}

/** Compares the week's total at the top of the list with the days below it that belong to that week. */
function checkWeek(rows: Row[], drafts: IncomeDraft[], photoDay: Day): string | null {
  const at = rows.findIndex((r) => weekOn(r, photoDay));
  if (at < 0) return null;
  const week = weekOn(rows[at], photoDay)!;
  const total = amountsIn(rows[at + 1]?.text ?? '')[0];
  if (total == null) return null;
  const sum = drafts.filter((d) => inRange(d.day, week)).reduce((s, d) => s + (d.gross ?? 0), 0);
  if (sum === total) return `${formatDayShort(week.start)} haftasının toplamıyla tutuyor: ${formatTL(total, true)}.`;
  return `Haftanın toplamı ${formatTL(total, true)}, bu ekranda okunan günlerin toplamı ${formatTL(sum, true)}. Listenin devamı başka görüntüdeyse sorun yok; değilse rakamları kontrol et.`;
}

/** A week or a single day opened from the list. */
function parseTotal(rows: Row[], photoDay: Day): IncomeDraft {
  const after = (word: string, ...not: string[]) => {
    const i = rows.findIndex((r) => r.folded.includes(word) && !not.some((n) => r.folded.includes(n)));
    return i < 0 ? null : (amountsIn(rows[i].text).at(-1) ?? amountsIn(rows[i + 1]?.text ?? '')[0] ?? null);
  };
  const total = after('toplam kazanc');
  const tips = after('bahsis');
  const week = rows.map((r) => weekOn(r, photoDay)).find((w) => w != null) ?? null;
  const single = week ? null : rows.flatMap(labelsOn)[0];
  const label = single ? resolveDay(single[1], single[2], single[3], photoDay, null) : null;
  const online = rows.map((r) => ONLINE.exec(r.folded)).find((m) => m != null);
  return {
    kind: 'gelir',
    day: week ? (week.end < photoDay ? week.end : photoDay) : (label?.day ?? photoDay),
    platform: PLATFORM,
    // The total includes the tips, which are kept apart in the ledger.
    gross: after('ucretler') ?? (total == null ? null : total - (tips ?? 0)),
    tips,
    packages: rows.map(orders).find((n) => n != null) ?? null,
    minutes: online ? Number(online[1]) * 60 + Number(online[2] ?? 0) : null,
    ...(week ? { week } : {}),
    ...(label?.guessed ? { dayGuessed: true } : {}),
  };
}

const DURATION = /(\d{1,2})\s*h(?:\s*(\d{1,2})\s*m)?/;
const SLOT = /(\d{1,2}:\d{2})\s*[-–—]\s*(\d{1,2}:\d{2})/;
const durationOf = (text: string) => {
  const m = DURATION.exec(text);
  return m ? Number(m[1]) * 60 + Number(m[2] ?? 0) : null;
};

/** "Kusadasi s.p." names the starting point. A smudged spelling loses against a clean one, then against the more frequent. */
function pickArea(names: string[]): string | null {
  const clean = names.filter((n) => /^\p{Lu}\p{Ll}+(\s\p{L}+)*$/u.test(n));
  const pool = clean.length > 0 ? clean : names;
  const count = (n: string) => pool.filter((x) => x === n).length;
  return [...pool].sort((a, b) => count(b) - count(a))[0] ?? null;
}

/** The shift history: a heading per day with the hours worked, then the day's shifts. */
function parseShifts(rows: Row[]): HoursDraft[] {
  const days: { day: Day; total: number | null; sum: number; start: number | null }[] = [];
  const areas: string[] = [];
  for (const r of rows) {
    const day = FULL_DAYS.some((d) => r.folded.includes(d)) ? parseTurkishDate(r.text) : null;
    if (day) {
      days.push({ day, total: durationOf(r.folded), sum: 0, start: null });
      continue;
    }
    const place = /^(.+?)\s+s\.?\s?p\.?$/i.exec(r.text.trim());
    if (place) areas.push(place[1].trim());
    const slot = SLOT.exec(r.text);
    const current = days.at(-1);
    if (!slot || !current) continue;
    const start = parseClock(slot[1]);
    const end = parseClock(slot[2]);
    if (start == null || end == null) continue;
    current.start = current.start == null ? start : Math.min(current.start, start);
    // A shift may end after midnight ("21:21 – 01:04").
    current.sum += (end - start + 1440) % 1440;
  }
  const area = pickArea(areas);
  return days
    // The heading's figure leaves breaks out, so it is preferred to adding up the shifts.
    .map((d) => ({ day: d.day, platform: PLATFORM, minutes: d.total ?? d.sum, startMinute: d.start, area }))
    .filter((d) => d.minutes > 0 && d.minutes <= 1440);
}

/** null when the photo is not a screen of this app. */
export function parseRider(rows: Row[], photoDay: Day): RiderScan | null {
  const any = (...words: string[]) => rows.some((r) => words.some((w) => r.folded.includes(w)));
  const delivered = rows.some((r) => DELIVERED.test(r.folded));

  if (any('toplam kazanc') && (delivered || any('cevrimici sure')) && rows.some((r) => labelsOn(r).length > 0)) {
    return { kind: 'odemeler', drafts: [parseTotal(rows, photoDay)], message: null };
  }
  if (delivered) {
    const drafts = parseDays(rows, photoDay);
    if (drafts.length > 0) return { kind: 'odemeler', drafts, message: checkWeek(rows, drafts, photoDay) };
  }
  if (any('slot')) {
    const hours = parseShifts(rows);
    if (hours.length > 0) return { kind: 'slotlar', hours };
    return {
      kind: 'bilgi',
      message: 'Bu ekranda kazanç yok. Kazanç için Menü › Ödemeler, çalıştığın saatler için Slotlar › Geçmiş ekranının görüntüsünü ekle.',
    };
  }
  return null;
}

