import { addDays, monthsIn, parseTurkishDate, weekdayIndex, weekOf } from './dates';
import { formatMinutes, formatTL, kurusToInput, parseDecimal, parseKurus } from './money';

describe('parseKurus', () => {
  it.each([
    ['1.234,56', 123456],
    ['1234,56', 123456],
    ['₺1.234', 123400],
    ['1234 TL', 123400],
    ['12.50', 1250],
    ['100.000', 10000000],
    ['0,5', 50],
  ])('%s → %d', (input, expected) => {
    expect(parseKurus(input)).toBe(expected);
  });

  it.each(['', 'abc', '12,34,56', null])('rejects %p', (input) => {
    expect(parseKurus(input)).toBeNull();
  });
});

describe('number helpers', () => {
  it('parses decimals with comma or dot', () => {
    expect(parseDecimal('8,5')).toBe(8.5);
    expect(parseDecimal('8.5')).toBe(8.5);
    expect(parseDecimal('')).toBeNull();
  });

  it('formats money and minutes in Turkish', () => {
    expect(formatTL(6922400)).toBe('69.224 TL');
    expect(formatTL(26625, true)).toBe('266,25 TL');
    expect(kurusToInput(123450)).toBe('1234,50');
    expect(kurusToInput(100000)).toBe('1000');
    expect(formatMinutes(510)).toBe('8 sa 30 dk');
    expect(formatMinutes(45)).toBe('45 dk');
  });
});

describe('dates', () => {
  it('weeks start on Monday', () => {
    expect(weekdayIndex('2026-12-07')).toBe(0);
    expect(weekdayIndex('2026-12-13')).toBe(6);
    expect(weekOf('2026-12-10')).toEqual({ start: '2026-12-07', end: '2026-12-13' });
  });

  it('crosses month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(monthsIn({ start: '2026-11-30', end: '2027-01-02' })).toEqual(['2026-11', '2026-12', '2027-01']);
  });

  it('reads receipt dates and rejects impossible ones', () => {
    expect(parseTurkishDate('TARIH: 10.12.2026 SAAT 14:22')).toBe('2026-12-10');
    expect(parseTurkishDate('10/12/26')).toBe('2026-12-10');
    expect(parseTurkishDate('31.02.2026')).toBeNull();
    expect(parseTurkishDate('fiş no 1234')).toBeNull();
  });
});
