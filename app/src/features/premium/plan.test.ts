import { canUse, FREE_HISTORY_DAYS, NO_SUBSCRIPTION, PAID_FEATURES, PAYWALL_ENABLED, PLAN_ROWS, visibleRange } from './plan';

const subscribed = { active: true, trial: false, until: '2027-01-10' };

describe('paywall switch', () => {
  it('ships switched off: no store products exist yet, so nothing may be locked', () => {
    expect(PAYWALL_ENABLED).toBe(false);
    for (const feature of PAID_FEATURES) expect(canUse(feature, NO_SUBSCRIPTION)).toBe(true);
  });

  it('locks every paid feature for a free user once it is on, and opens them for a subscriber or a trial', () => {
    for (const feature of PAID_FEATURES) {
      expect(canUse(feature, NO_SUBSCRIPTION, true)).toBe(false);
      expect(canUse(feature, subscribed, true)).toBe(true);
      expect(canUse(feature, { active: true, trial: true, until: null }, true)).toBe(true);
    }
  });
});

describe('free history', () => {
  const asOf = '2026-12-10';
  const earliest = '2026-11-11'; // 30 days counting today

  it('covers 30 days', () => {
    expect(FREE_HISTORY_DAYS).toBe(30);
  });

  it('leaves a subscriber\'s range alone', () => {
    const year = { start: '2026-01-01', end: '2026-12-31' };
    expect(visibleRange(year, asOf, true)).toEqual(year);
  });

  it('shows this week and this month whole', () => {
    const week = { start: '2026-12-07', end: '2026-12-13' };
    const month = { start: '2026-12-01', end: '2026-12-31' };
    expect(visibleRange(week, asOf, false)).toEqual(week);
    expect(visibleRange(month, asOf, false)).toEqual(month);
  });

  it('cuts an older start to the first free day', () => {
    expect(visibleRange({ start: '2026-11-01', end: '2026-11-30' }, asOf, false)).toEqual({ start: earliest, end: '2026-11-30' });
    expect(visibleRange({ start: '2026-01-01', end: '2026-12-31' }, asOf, false)).toEqual({ start: earliest, end: '2026-12-31' });
    expect(visibleRange({ start: earliest, end: earliest }, asOf, false)).toEqual({ start: earliest, end: earliest });
  });

  it('hides a period that ended before the free days', () => {
    expect(visibleRange({ start: '2026-10-01', end: '2026-10-31' }, asOf, false)).toBeNull();
    expect(visibleRange({ start: '2026-11-01', end: '2026-11-10' }, asOf, false)).toBeNull();
  });
});

describe('plan table', () => {
  it('keeps daily entry free and names what the subscription adds', () => {
    expect(PLAN_ROWS[0]).toEqual({ label: 'Günlük kazanç ve masraf kaydı', free: 'Var', paid: 'Var' });
    expect(PLAN_ROWS.filter((row) => row.free === 'Yok').map((row) => row.paid)).toEqual(['Var', 'Var', 'Var']);
  });
});
