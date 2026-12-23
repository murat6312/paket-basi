import { addDays, addMonths, DAY_END, formatClock, formatDayName, monthsIn, parseClock, parseHours, parseTurkishDate, setDayEnd, untilDayEnds, weekdayIndex, weekOf, workDay } from './dates';
import { decimalToInput, formatMinutes, formatTL, kurusToInput, numberSuffix, parseDecimal, parseKurus } from './money';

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

  it.each([
    ['1.250', 1250],
    ['1.250,5', 1250.5],
    ['12.345.678', 12345678],
    ['85,5', 85.5],
    ['85.5', 85.5],
    ['85.50', 85.5],
    [' 1 250 ', 1250],
    ['0', 0],
  ])('reads %s as a Turkish number → %d', (input, expected) => {
    expect(parseDecimal(input)).toBe(expected);
  });

  it.each(['12km', '-3', '1,2,3', '1.25,5', 'abc', '.5'])('rejects %p', (input) => {
    expect(parseDecimal(input)).toBeNull();
  });

  it('reads every dot as a decimal point when asked (litres)', () => {
    expect(parseDecimal('7.812', { dotThousands: false })).toBe(7.812);
    expect(parseDecimal('7,812', { dotThousands: false })).toBe(7.812);
  });

  it('shows decimals for editing with a comma and without thousands separators', () => {
    expect(decimalToInput(85.5)).toBe('85,5');
    expect(decimalToInput(1250)).toBe('1250');
    expect(decimalToInput(null)).toBe('');
    expect(parseDecimal(decimalToInput(1250.5))).toBe(1250.5);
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

describe('the working day', () => {
  const at = (h: number, m = 0) => new Date(2026, 11, 26, h, m); // a Saturday
  afterEach(() => setDayEnd(DAY_END));

  it('gives the hours after midnight to the evening before', () => {
    expect([workDay(at(1, 30)), workDay(at(3, 59)), workDay(at(4)), workDay(at(23, 59))]).toEqual(['2026-12-25', '2026-12-25', '2026-12-26', '2026-12-26']);
    expect(workDay(new Date(2027, 0, 1, 2))).toBe('2026-12-31');
  });

  it('follows the hour the courier chose', () => {
    setDayEnd(0);
    expect(workDay(at(0, 5))).toBe('2026-12-26');
    setDayEnd(6);
    expect(workDay(at(5, 59))).toBe('2026-12-25');
  });

  it('knows how long the day still lasts', () => {
    expect(untilDayEnds(at(3))).toBe(3_600_000);
    expect(untilDayEnds(at(22))).toBe(6 * 3_600_000);
    setDayEnd(0);
    expect(untilDayEnds(at(23))).toBe(3_600_000);
  });
});

describe('months and years', () => {
  it('steps through months across a year', () => {
    expect(addMonths('2027-01', -1)).toBe('2026-12');
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-03', 0)).toBe('2026-03');
  });

  it('shows the year of a day from another year', () => {
    expect(formatDayName('2026-12-31', '2026-12-31')).toBe('31 Ara Per');
    expect(formatDayName('2026-12-31', '2027-01-01')).toBe('31 Ara 2026 Per');
  });
});

describe('clock times', () => {
  it.each([
    ['18:30', 1110],
    ['18.30', 1110],
    ['1830', 1110],
    ['830', 510],
    ['8', 480],
    ['00:05', 5],
    [' 23:59 ', 1439],
  ])('%s → %d', (input, expected) => {
    expect(parseClock(input)).toBe(expected);
  });

  it.each(['', '24:00', '18:60', '18:3', 'akşam', '183000', null])('rejects %p', (input) => {
    expect(parseClock(input)).toBeNull();
  });

  it.each([
    ['8:30', 510],
    ['8,5', 510],
    ['8.5', 510],
    ['8', 480],
    ['0:45', 45],
  ])('reads hours worked %s → %d minutes', (input, expected) => {
    expect(parseHours(input)).toBe(expected);
  });

  it.each(['8:75', '8 saat', 'x', '-2', '8:5'])('rejects hours worked %p', (input) => {
    expect(parseHours(input)).toBeNull();
  });

  it('formats minutes after midnight', () => {
    expect(formatClock(1110)).toBe('18:30');
    expect(formatClock(5)).toBe('00:05');
    expect(formatClock(1440)).toBe('00:00');
  });
});

describe('numberSuffix', () => {
  it.each([
    [2026, 'ya', 'dan'],
    [2025, 'e', 'ten'],
    [2027, 'ye', 'den'],
    [2030, 'a', 'dan'],
    [2040, 'a', 'tan'],
    [2023, 'e', 'ten'],
    [2000, 'e', 'den'],
    [2100, 'e', 'den'],
    [2024, 'e', 'ten'],
    [2029, 'a', 'dan'],
  ])('%d’%s, %d’%s', (n, to, from) => {
    expect(numberSuffix(n, 'to')).toBe(to);
    expect(numberSuffix(n, 'from')).toBe(from);
  });
});
