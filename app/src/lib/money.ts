// Money is stored as integer kuruş (1 TL = 100 kuruş) to avoid float drift.

/**
 * Reads a Turkish-formatted amount. "1.234,56", "1234,56", "₺1.234", "1234 TL" and "12.50" all work.
 * A dot followed by exactly three digits is a thousands separator; otherwise it is a decimal point.
 */
export function parseKurus(input: string | null | undefined): number | null {
  if (input == null) return null;
  let s = String(input).replace(/[₺\s]|TL|tl/g, '');
  if (!s) return null;
  if (s.includes(',')) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, '');
  }
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}

/**
 * Reads a Turkish-formatted number such as a distance: the comma is the decimal mark and a dot separates
 * thousands ("1.250" = 1250, "1.250,5" = 1250.5, "85,5" = 85.5), the same rule as `parseKurus`. A dot not
 * followed by groups of exactly three digits is still a decimal point, so "85.5" stays 85.5.
 * `dotThousands: false` reads every dot as a decimal point, for values that never reach a thousand (litres).
 * Null when empty or not a plain non-negative number ("12km", "-3", "1,2,3").
 */
export function parseDecimal(input: string | null | undefined, { dotThousands = true }: { dotThousands?: boolean } = {}): number | null {
  if (input == null) return null;
  let s = String(input).replace(/\s/g, '');
  if (!s) return null;
  if (s.includes(',')) {
    if (!/^(\d{1,3}(\.\d{3})+|\d+),\d+$/.test(s)) return null;
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (dotThousands && /^\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, '');
  }
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  return Number(s);
}

/** Value for an editable input, Turkish style without thousands separators: 85.5 → "85,5", 1250 → "1250". */
export function decimalToInput(value: number | null | undefined): string {
  if (value == null) return '';
  return String(Math.round(value * 1000) / 1000).replace('.', ',');
}

const tl0 = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0, minimumFractionDigits: 0 });
const tl2 = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2, minimumFractionDigits: 2 });

/** "69.224 TL"; with decimals: "266,25 TL". */
export function formatTL(kurus: number, decimals = false): string {
  const value = kurus / 100;
  return `${(decimals ? tl2 : tl0).format(value)} TL`;
}

/** "1.104". */
export const formatCount = (n: number): string => tl0.format(n);

/** Value for an editable input: "1234,5" style, no thousands separators. */
export function kurusToInput(kurus: number | null | undefined): string {
  if (kurus == null) return '';
  const value = kurus / 100;
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace('.', ',');
}

/** "8 sa 30 dk" from minutes. */
export function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m} dk`;
  return m === 0 ? `${h} sa` : `${h} sa ${m} dk`;
}

// Words for the last part of a number as it is read aloud; a Turkish suffix follows that word, not the digit.
const UNITS = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];
const TENS = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan'];

function lastWord(n: number): string {
  n = Math.abs(Math.trunc(n));
  if (n === 0) return 'sıfır';
  if (n % 10) return UNITS[n % 10];
  if (n % 100) return TENS[(n % 100) / 10];
  if (n % 1000) return 'yüz';
  if (n % 1_000_000) return 'bin';
  if (n % 1_000_000_000) return 'milyon';
  return 'milyar';
}

/**
 * Case suffix after a number, by how the number is read: 2026 ("altı") → "ya" / "dan", 2025 ("beş") → "e" / "ten",
 * 2030 ("otuz") → "a" / "dan". `to` is the dative ("2026’ya"), `from` the ablative ("2026’dan").
 */
export function numberSuffix(n: number, kind: 'to' | 'from'): string {
  const word = lastWord(n);
  const vowels = word.match(/[aıoueiöü]/g) ?? ['e'];
  const back = 'aıou'.includes(vowels[vowels.length - 1]);
  const endsInVowel = /[aıoueiöü]$/.test(word);
  if (kind === 'to') return `${endsInVowel ? 'y' : ''}${back ? 'a' : 'e'}`;
  const voiceless = /[fstkçşhp]$/.test(word);
  return `${voiceless ? 't' : 'd'}${back ? 'a' : 'e'}n`;
}
