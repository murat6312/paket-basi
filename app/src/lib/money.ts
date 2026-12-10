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

/** Reads a plain decimal like "8,5" or "8.5"; null when empty or invalid. */
export function parseDecimal(input: string | null | undefined): number | null {
  if (input == null) return null;
  const s = String(input).trim().replace(',', '.');
  if (!s || !/^\d+(\.\d+)?$/.test(s)) return null;
  return Number(s);
}

const tl0 = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0, minimumFractionDigits: 0 });
const tl2 = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2, minimumFractionDigits: 2 });

/** "69.224 TL"; with decimals: "266,25 TL". */
export function formatTL(kurus: number, decimals = false): string {
  const value = kurus / 100;
  return `${(decimals ? tl2 : tl0).format(value)} TL`;
}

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
