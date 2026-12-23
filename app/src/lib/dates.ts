// Dates are local calendar days stored as "YYYY-MM-DD" strings.

export type Day = string;

const pad = (n: number) => String(n).padStart(2, '0');

export function toDay(d: Date): Day {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromDay(day: Day): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function today(): Day {
  return toDay(new Date());
}

export function addDays(day: Day, n: number): Day {
  const d = fromDay(day);
  d.setDate(d.getDate() + n);
  return toDay(d);
}

/** 0 = Monday … 6 = Sunday. */
export function weekdayIndex(day: Day): number {
  return (fromDay(day).getDay() + 6) % 7;
}

export const WEEKDAYS = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
export const WEEKDAYS_SHORT = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

export type Range = { start: Day; end: Day }; // inclusive

export function weekOf(day: Day): Range {
  const start = addDays(day, -weekdayIndex(day));
  return { start, end: addDays(start, 6) };
}

export function monthOf(day: Day): Range {
  const d = fromDay(day);
  return {
    start: toDay(new Date(d.getFullYear(), d.getMonth(), 1)),
    end: toDay(new Date(d.getFullYear(), d.getMonth() + 1, 0)),
  };
}

export function yearOf(day: Day): Range {
  const y = day.slice(0, 4);
  return { start: `${y}-01-01`, end: `${y}-12-31` };
}

export function inRange(day: Day, r: Range): boolean {
  return day >= r.start && day <= r.end;
}

/** "2026-12" month keys covered by a range. */
export function monthsIn(r: Range): string[] {
  const out: string[] = [];
  let d = fromDay(r.start);
  d = new Date(d.getFullYear(), d.getMonth(), 1);
  const endKey = r.end.slice(0, 7);
  for (;;) {
    const key = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
    out.push(key);
    if (key >= endKey) break;
    d = new Date(d.getFullYear(), d.getMonth() + 1, 1);
  }
  return out;
}

export function daysInMonth(monthKey: string): number {
  const [y, m] = monthKey.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

/** "10 Aralık 2026" */
export function formatDay(day: Day): string {
  const d = fromDay(day);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** "10 Ara" */
export function formatDayShort(day: Day): string {
  const d = fromDay(day);
  return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
}

/** "14 Ara Pzt" */
export function formatDayName(day: Day): string {
  return `${formatDayShort(day)} ${WEEKDAYS_SHORT[weekdayIndex(day)]}`;
}

export function formatMonth(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

/** Accepts "10.12.2026", "10/12/2026", "10-12-26"; returns null when not a real date. */
export function parseTurkishDate(s: string): Day | null {
  const m = /(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/.exec(s);
  if (!m) return null;
  const d = Number(m[1]);
  const mo = Number(m[2]);
  let y = Number(m[3]);
  if (y < 100) y += 2000;
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 2000 || y > 2100) return null;
  const date = new Date(y, mo - 1, d);
  if (date.getMonth() !== mo - 1) return null;
  return toDay(date);
}

/** Reads a clock time such as "18:30", "18.30", "1830" or "18"; returns minutes after midnight, or null. */
export function parseClock(input: string | null | undefined): number | null {
  if (input == null) return null;
  const m = /^(\d{1,2})(?:[:.,\s]?(\d{2}))?$/.exec(input.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = m[2] == null ? 0 : Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

/** "18:30" from minutes after midnight. */
export function formatClock(minute: number): string {
  const t = ((Math.round(minute) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`;
}

/** Reads hours worked: "8,5", "8.5" or "8" as hours, "8:30" as hours and minutes. Minutes, or null when unreadable. */
export function parseHours(input: string | null | undefined): number | null {
  if (input == null) return null;
  const s = input.trim();
  const hm = /^(\d{1,3}):(\d{2})$/.exec(s);
  if (hm) return Number(hm[2]) > 59 ? null : Number(hm[1]) * 60 + Number(hm[2]);
  if (!/^\d{1,3}([.,]\d{1,2})?$/.test(s)) return null;
  return Math.round(Number(s.replace(',', '.')) * 60);
}
