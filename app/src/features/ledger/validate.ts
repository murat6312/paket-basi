// Reads the typed fields of the income and expense forms (typed by hand or read from a photo).
// Anything that cannot be read is refused with a message, never saved as zero or empty.

import { calendarToday, type Day, parseClock, parseHours } from '@/lib/dates';
import { parseDecimal, parseKurus } from '@/lib/money';

/** One entry never reaches 1.000.000 TL; a longer number is a typo. In kuruş. */
export const MAX_AMOUNT = 100_000_000;
export const MAX_PACKAGES = 999;
/** Kilometres on one entry; a weekly bank payout may carry a week's distance. */
export const MAX_KM = 5000;
export const MAX_LITERS = 200;

export type Problem = { title: string; message: string };
export type Read<T> = { ok: true; value: T } | { ok: false; problem: Problem };

const ok = <T>(value: T): Read<T> => ({ ok: true, value });
const fail = (title: string, message: string): Read<never> => ({ ok: false, problem: { title, message } });

/** An amount in kuruş. An empty field gives `empty` when it is a number, else it is required and `empty` is the message. */
export function readAmount(input: string, name: string, empty: number | string): Read<number> {
  if (!input.trim()) return typeof empty === 'number' ? ok(empty) : fail(`${name} eksik`, empty);
  const v = parseKurus(input);
  if (v == null) return fail(`${name} okunamadı`, `Tutarı 1.250 ya da 1250,50 gibi yalnız rakamla yaz.`);
  if (v < 0) return fail(`${name} eksi olamaz`, `Tutarı eksi işareti olmadan yaz.`);
  if (v > MAX_AMOUNT) return fail(`${name} çok büyük`, `${input.trim()} TL tek bir kayıt için fazla. Tutarı kontrol et.`);
  return ok(v);
}

/** A record belongs to a day that has come: a misread date must not hide an earning in the future. */
export function readDay(day: Day, now: Day = calendarToday()): Read<Day> {
  return day > now ? fail('Bu gün henüz gelmedi', 'Kayıt bugünden sonraki bir güne yazılamaz. Tarihi düzelt.') : ok(day);
}

export type WorkInput = { gross: string; tips: string; packages: string; hours: string; start: string; km: string };
export type WorkFields = { gross: number; tips: number; packages: number; minutes: number; startMinute: number | null; km: number | null };

/** `multiDay`: a bank payout, which may cover a week, so its hours are not capped at one day. */
export function readWork(f: WorkInput, { multiDay = false }: { multiDay?: boolean } = {}): Read<WorkFields> {
  const gross = readAmount(f.gross, 'Kazanç', 'Platformun ödediği tutarı yaz.');
  if (!gross.ok) return gross;
  const tips = readAmount(f.tips, 'Bahşiş', 0);
  if (!tips.ok) return tips;
  if (gross.value + tips.value === 0) return fail('Kazanç sıfır', 'Kazanç ya da bahşişten biri sıfırdan büyük olmalı.');

  let packages = 0;
  if (f.packages.trim()) {
    if (!/^\d+$/.test(f.packages.trim()) || Number(f.packages) > MAX_PACKAGES) {
      return fail('Paket sayısı okunamadı', `Paketi 0 ile ${MAX_PACKAGES} arasında tam sayı olarak yaz.`);
    }
    packages = Number(f.packages);
  }

  let minutes = 0;
  if (f.hours.trim()) {
    const m = parseHours(f.hours);
    if (m == null) return fail('Çalışılan saat okunamadı', 'Saati 8,5 ya da 8:30 gibi yaz; bilmiyorsan boş bırak.');
    if (m > (multiDay ? 7 * 24 : 24) * 60) return fail('Çalışılan saat çok fazla', 'Bir günde en çok 24 saat çalışılır. Saati kontrol et.');
    minutes = m;
  }

  const startMinute = parseClock(f.start);
  if (f.start.trim() && startMinute == null) {
    return fail('Başlangıç saati okunamadı', 'Saati 18:30, 8:30 ya da 1830 gibi yaz; bilmiyorsan boş bırak.');
  }

  let km: number | null = null;
  if (f.km.trim()) {
    km = parseDecimal(f.km);
    if (km == null) return fail('Kilometre okunamadı', 'Kilometreyi yalnız rakamla yaz: 85, 85,5 ya da 1.250.');
    if (km > MAX_KM) return fail('Kilometre çok fazla', `${f.km.trim()} km tek bir kayıt için fazla. Ondalık için virgül kullan: 85,5.`);
  }

  return ok({ gross: gross.value, tips: tips.value, packages, minutes, startMinute, km });
}

export type ExpenseFields = { amount: number; liters: number | null };

export function readExpense(f: { amount: string; liters: string }, fuel: boolean): Read<ExpenseFields> {
  const amount = readAmount(f.amount, 'Tutar', 'Ödediğin tutarı yaz.');
  if (!amount.ok) return amount;
  if (amount.value === 0) return fail('Tutar sıfır', 'Ödediğin tutarı yaz.');
  let liters: number | null = null;
  if (fuel && f.liters.trim()) {
    // A fill-up is never thousands of litres, so "7.812" read off a pump receipt is 7,812 L.
    liters = parseDecimal(f.liters, { dotThousands: false });
    if (liters == null || liters > MAX_LITERS) return fail('Litre okunamadı', 'Litreyi 7,8 gibi yaz; bilmiyorsan boş bırak.');
  }
  return ok({ amount: amount.value, liters });
}
